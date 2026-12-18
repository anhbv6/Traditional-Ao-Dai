"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { OPEN_APPROVAL_WHERE } from "@repo/db";
import { toVnd } from "@repo/shared";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { returnTicketSelect, toAfterSalesTicket } from "../queries/returns.queries";
import { performReturnTicketSchema } from "../schemas/returns.schemas";

/**
 * Xử lý một bước trên phiếu bảo hành & hoàn trả (tiếp nhận, từ chối, nhận áo, hoàn tất sửa/đổi,
 * gửi duyệt hoàn tiền, đóng phiếu hoặc ghi chú nội bộ).
 * Riêng `REQUEST_REFUND` tự động tạo `ApprovalRequest(REFUND)` nếu phiếu gắn với đơn hàng thật.
 */
export async function performReturnTicketAction(raw: z.input<typeof performReturnTicketSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.returns);
  if (!auth.success) return auth;

  const input = parseActionInput(performReturnTicketSchema, raw);
  if (!input.success) return input;
  const { ticketId, action } = input.data;
  const actorName = auth.user.name || auth.user.email || "Admin";

  try {
    const result = await prisma.$transaction(async (tx) => {
      const reference = await tx.returnTicket.findUnique({ where: { id: ticketId }, select: { orderId: true } });
      if (reference?.orderId) await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${reference.orderId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "ReturnTicket" WHERE "id" = ${ticketId} FOR UPDATE`;
      const ticket = await tx.returnTicket.findUnique({
        where: { id: ticketId },
        select: {
          id: true,
          code: true,
          service: true,
          status: true,
          isCustomFit: true,
          orderId: true,
          orderCode: true,
          itemPrice: true,
          trackingCode: true,
        },
      });
      if (!ticket) return { success: false as const, error: "RETURN_TICKET_NOT_FOUND" };

      // Áo may đo không thuộc phạm vi đổi / trả hàng (chỉ nhận bảo hành / chỉnh sửa)
      const customFitBlocked = ticket.isCustomFit && (ticket.service === "EXCHANGE" || ticket.service === "RETURN");
      if (customFitBlocked && (action.kind === "ACCEPT" || action.kind === "REQUEST_REFUND")) {
        return { success: false as const, error: "RETURN_TICKET_INVALID_TRANSITION" };
      }

      // Kiểm tra hợp lệ chuyển trạng thái ở server
      const valid =
        action.kind === "NOTE" ||
        ((action.kind === "ACCEPT" || action.kind === "REJECT") && ticket.status === "NEW") ||
        (action.kind === "RECEIVE" && ticket.status === "ACCEPTED") ||
        (action.kind === "READY" && ticket.status === "RECEIVED" && ticket.service !== "RETURN") ||
        (action.kind === "REQUEST_REFUND" && ticket.status === "RECEIVED" && ticket.service === "RETURN") ||
        (action.kind === "DONE" && ticket.status === "READY" && ticket.service !== "RETURN");
      if (!valid) return { success: false as const, error: "RETURN_TICKET_INVALID_TRANSITION" };
      if (action.kind === "REQUEST_REFUND") {
        if (!ticket.orderId) return { success: false as const, error: "ORDER_NOT_FOUND" };
        const duplicate = await tx.approvalRequest.findFirst({ where: { ...OPEN_APPROVAL_WHERE, targetId: ticket.orderId }, select: { id: true } });
        if (duplicate) return { success: false as const, error: "APPROVAL_ALREADY_PENDING" };
        const order = await tx.order.findUnique({ where: { id: ticket.orderId }, select: { paidAmount: true } });
        if (!order || order.paidAmount.lt(ticket.itemPrice)) return { success: false as const, error: "REFUND_EXCEEDS_PAID" };
      }

      const eventKind =
        action.kind === "ACCEPT"
          ? "ACCEPTED"
          : action.kind === "REJECT"
            ? "REJECTED"
            : action.kind === "RECEIVE"
              ? "RECEIVED"
              : action.kind === "READY"
                ? "READY"
                : action.kind === "REQUEST_REFUND"
                  ? "REFUND_REQUESTED"
                  : action.kind === "DONE"
                    ? "DONE"
                    : "NOTE";

      const nextStatus =
        action.kind === "ACCEPT"
          ? "ACCEPTED"
          : action.kind === "REJECT"
            ? "REJECTED"
            : action.kind === "RECEIVE"
              ? "RECEIVED"
              : action.kind === "READY" || action.kind === "REQUEST_REFUND"
                ? "READY"
                : action.kind === "DONE"
                  ? "DONE"
                  : ticket.status;

      const updated = await tx.returnTicket.update({
        where: { id: ticket.id },
        data: {
          status: nextStatus,
          ...(action.kind === "ACCEPT" ? { appointmentAt: action.appointmentAt ? new Date(action.appointmentAt) : null } : {}),
          ...(action.kind === "RECEIVE" ? { trackingCode: action.trackingCode ?? ticket.trackingCode } : {}),
          ...(action.kind === "READY" ? { fee: action.fee } : {}),
          events: {
            create: {
              kind: eventKind,
              note: action.note || null,
              actorId: auth.user.id,
              actorName,
            },
          },
        },
        select: returnTicketSelect,
      });

      let createdApproval = false;
      if (action.kind === "REQUEST_REFUND" && ticket.orderId) {
          await tx.approvalRequest.create({
            data: {
              actionType: "REFUND",
              targetId: ticket.orderId,
              description: action.note || `Hoàn tiền theo phiếu trả hàng ${ticket.code} (${ticket.orderCode})`,
              payload: {
                orderId: ticket.orderId,
                returnTicketId: ticket.id,
                ticketCode: ticket.code,
                amount: toVnd(ticket.itemPrice),
              },
              requestedById: auth.user.id,
            },
          });
          createdApproval = true;
      }

      return { success: true as const, data: toAfterSalesTicket(updated), createdApproval };
    });

    if (!result.success) return result;

    await recordAudit({
      actorId: auth.user.id,
      action: `RETURN_TICKET_${action.kind}`,
      targetType: "RETURN_TICKET",
      targetId: ticketId,
      metadata: { code: result.data.code, status: result.data.status },
    });

    revalidatePath("/[locale]/admin/returns", "page");
    if (result.createdApproval) {
      revalidatePath("/[locale]/admin/approvals", "layout");
      revalidatePath("/[locale]/admin/orders", "page");
    }

    return { success: true as const, data: result.data };
  } catch (error) {
    console.error("Lỗi performReturnTicketAction:", error);
    return { success: false as const, error: "RETURN_TICKET_UPDATE_FAILED" };
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { cancelUnpaidOrder, type ApprovalStatus, type PaymentStatus, type Prisma } from "@repo/db";
import { toVnd } from "@repo/shared";
import { computePrepayAmount, type PaymentMethod } from "@repo/shared/orders";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { getAuditIpAddress, recordAudit } from "../../../core/server/audit.server";
import { ADMIN_ACTION_ACCESS, canAccess } from "../../../core/session/permissions";
import { getApprovalRequestsQuery } from "../queries/approval.queries";
import { executeRefundSchema, listApprovalsSchema, reviewApprovalSchema } from "../schemas/approval.schemas";

function readPayloadRecord(payload: Prisma.JsonValue | null): Record<string, unknown> {
  return payload && typeof payload === "object" && !Array.isArray(payload) ? (payload as Record<string, unknown>) : {};
}

function readPayloadMoney(payload: Prisma.JsonValue | null, key: string): number | null {
  const raw = readPayloadRecord(payload)[key];
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const rounded = Math.round(raw);
  return rounded > 0 ? rounded : null;
}

function readPayloadString(payload: Prisma.JsonValue | null, key: string): string | null {
  const raw = readPayloadRecord(payload)[key];
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function resolvePaymentStatus(paid: number, total: number, refundedFull: boolean): PaymentStatus {
  if (refundedFull) return "REFUNDED";
  if (total === 0) return "PAID";
  if (paid <= 0) return "UNPAID";
  if (paid < total) return "PARTIALLY_PAID";
  return "PAID";
}

/**
 * Server Action: Lấy danh sách yêu cầu phê duyệt
 */
export async function getApprovalRequestsAction(raw: z.input<typeof listApprovalsSchema>) {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  const input = parseActionInput(listApprovalsSchema, raw);
  if (!input.success) return input;
  const { view, status } = input.data;

  // Hàng đợi và lịch sử là dữ liệu của mọi nhân viên → chỉ người duyệt; "mine" luôn khóa theo người gửi từ phiên
  if (view !== "mine" && !canAccess(auth.user, ADMIN_ACTION_ACCESS.reviewApproval)) {
    return { success: false, error: "STAFF_PERMISSION_DENIED" };
  }

  const RESOLVED: ApprovalStatus[] = ["APPROVED", "REJECTED"];
  const statuses: ApprovalStatus[] | undefined =
    view === "queue"
      ? ["PENDING"]
      : view === "history"
        ? status && status !== "PENDING"
          ? [status]
          : RESOLVED
        : status
          ? [status]
          : undefined;

  try {
    const data = await getApprovalRequestsQuery(
      statuses,
      view === "mine" ? auth.user.id : undefined,
      view === "queue",
      view === "history"
    );
    return {
      success: true,
      data,
    };
  } catch (error) {
    console.error("Lỗi Action getApprovalRequestsAction:", error);
    return {
      success: false,
      error: "APPROVAL_LIST_FAILED",
    };
  }
}

/**
 * Server Action: Admin phê duyệt hoặc từ chối yêu cầu của Staff.
 * Khi duyệt thành công, hệ thống tự thực thi nghiệp vụ tương ứng trong cùng một transaction:
 * - CANCEL_ORDER: hủy đơn, hoàn tồn kho SKU, hoàn lượt voucher & suất sale.
 * - REFUND: ghi bút toán hoàn tiền OrderPaymentEntry, cập nhật paidAmount / paymentStatus / orderStatus, đóng ReturnTicket liên kết (nếu có).
 * - MANUAL_DISCOUNT: cộng discountAmount, trừ totalAmount, tính lại paymentStatus.
 */
export async function reviewApprovalRequestAction(raw: z.input<typeof reviewApprovalSchema>) {
  const auth = await authorizeAdminAction(ADMIN_ACTION_ACCESS.reviewApproval);
  if (!auth.success) return auth;

  const parsed = parseActionInput(reviewApprovalSchema, raw);
  if (!parsed.success) return parsed;
  const input = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.approvalRequest.findUnique({
        where: { id: input.requestId },
      });

      if (!existing) {
        return { success: false as const, error: "APPROVAL_NOT_FOUND" };
      }

      if (existing.status !== "PENDING") {
        return { success: false as const, error: "APPROVAL_ALREADY_PROCESSED" };
      }

      const isApproving = input.status === "APPROVED";
      const orderAction =
        isApproving && ["CANCEL_ORDER", "REFUND", "MANUAL_DISCOUNT"].includes(existing.actionType)
          ? existing.actionType
          : null;

      if (orderAction && existing.targetId) {
        await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${existing.targetId} FOR UPDATE`;
      }

      const order =
        orderAction && existing.targetId
          ? await tx.order.findUnique({
              where: { id: existing.targetId },
              select: {
                id: true,
                orderStatus: true,
                paymentStatus: true,
                paidAmount: true,
                discountAmount: true,
                totalAmount: true,
                paymentMethod: true,
                depositAmount: true,
                depositPercent: true,
                stockReserved: true,
                voucherId: true,
                items: {
                  select: {
                    productId: true,
                    variantId: true,
                    quantity: true,
                    isCustomFit: true,
                    saleEventId: true,
                  },
                  orderBy: { id: "asc" },
                },
              },
            })
          : null;

      if (orderAction && !order) {
        return { success: false as const, error: "ORDER_NOT_FOUND" };
      }

      // Kiểm tra điều kiện nghiệp vụ trước khi chốt trạng thái phê duyệt
      if (orderAction === "CANCEL_ORDER" && order) {
        if (["SHIPPING", "DELIVERED", "CANCELLED", "REFUNDED"].includes(order.orderStatus)) {
          return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
        }
        if (order.paidAmount.gt(0)) {
          return { success: false as const, error: "ORDER_CANCEL_REQUIRES_REFUND" };
        }
      }

      let refundAmount = 0;
      if (orderAction === "REFUND" && order) {
        const paid = toVnd(order.paidAmount);
        if (paid <= 0) {
          return { success: false as const, error: "REFUND_EXCEEDS_PAID" };
        }
        refundAmount = readPayloadMoney(existing.payload, "amount") ?? 0;
        if (refundAmount <= 0 || refundAmount > paid) {
          return { success: false as const, error: "REFUND_EXCEEDS_PAID" };
        }
      }

      let manualDiscountAmount = 0;
      if (orderAction === "MANUAL_DISCOUNT" && order) {
        if (["CANCELLED", "REFUNDED"].includes(order.orderStatus)) {
          return { success: false as const, error: "ORDER_CLOSED" };
        }
        const delta = readPayloadMoney(existing.payload, "amount");
        if (!delta) {
          return { success: false as const, error: "MANUAL_DISCOUNT_INVALID" };
        }
        const paid = toVnd(order.paidAmount);
        const total = toVnd(order.totalAmount);
        if (total - delta < paid) {
          return { success: false as const, error: "MANUAL_DISCOUNT_EXCEEDS_REMAINING" };
        }
        manualDiscountAmount = delta;
      }

      // Khóa lạc quan: chỉ cập nhật khi yêu cầu vẫn đang PENDING
      const updated = await tx.approvalRequest.updateMany({
        where: { id: input.requestId, status: "PENDING" },
        data: {
          status: input.status,
          reviewedById: auth.user.id,
          reviewedAt: new Date(),
          executedAt: isApproving && orderAction !== "REFUND" ? new Date() : null,
          rejectReason: input.status === "REJECTED" ? input.rejectReason : null,
        },
      });
      if (updated.count !== 1) return { success: false as const, error: "APPROVAL_ALREADY_PROCESSED" };

      let touchedPromotions = false;
      let touchedReturnTicket = false;

      // ─── 1. Thực thi Hủy đơn ──────────────────────────────────────────────
      if (orderAction === "CANCEL_ORDER" && order) {
        if (!(await cancelUnpaidOrder(tx, order.id, new Date()))) throw new Error("ORDER_CHANGED_RETRY");
        touchedPromotions = Boolean(order.voucherId || order.items.some((item) => item.saleEventId));
      }

      // Hoàn tiền được phê duyệt trước, kế toán ghi nhận thực chi ở action riêng.
      if (!isApproving && existing.actionType === "REFUND") {
        const ticketId = readPayloadString(existing.payload, "returnTicketId");
        if (ticketId && existing.targetId) {
          const ticket = await tx.returnTicket.updateMany({ where: { id: ticketId, orderId: existing.targetId, status: "READY" }, data: { status: "RECEIVED" } });
          touchedReturnTicket = ticket.count > 0;
        }
      }

      // ─── 3. Thực thi Giảm giá tay ─────────────────────────────────────────
      if (orderAction === "MANUAL_DISCOUNT" && order && manualDiscountAmount > 0) {
        const paid = toVnd(order.paidAmount);
        const nextDiscount = toVnd(order.discountAmount) + manualDiscountAmount;
        const nextTotal = toVnd(order.totalAmount) - manualDiscountAmount;
        const originalTotal = toVnd(order.totalAmount);
        const originalDeposit = toVnd(order.depositAmount);
        const percent = order.depositPercent ?? (originalTotal > 0 ? Math.round(originalDeposit * 100 / originalTotal) : 30);
        const method = order.paymentMethod as PaymentMethod;
        const depositAmount = ["COD", "BANK_TRANSFER", "DEPOSIT"].includes(method) ? computePrepayAmount(nextTotal, method, percent) : Math.min(originalDeposit, nextTotal);

        await tx.order.update({
          where: { id: order.id, totalAmount: order.totalAmount },
          data: {
            discountAmount: nextDiscount,
            totalAmount: nextTotal,
            depositAmount,
            paymentStatus: resolvePaymentStatus(paid, nextTotal, false),
          },
        });
      }

      const data = await tx.approvalRequest.findUniqueOrThrow({
        where: { id: input.requestId },
        include: {
          requestedBy: { select: { id: true, name: true, email: true } },
          reviewedBy: { select: { id: true, name: true, email: true } },
        },
      });

      return {
        success: true as const,
        data,
        affectedOrderId: order?.id ?? null,
        touchedPromotions,
        touchedReturnTicket,
      };
    });

    if (!result.success) return result;
    const { data, affectedOrderId, touchedPromotions, touchedReturnTicket } = result;

    await recordAudit({
      actorId: auth.user.id,
      action: input.status === "APPROVED" ? "APPROVAL_APPROVED" : "APPROVAL_REJECTED",
      targetType: "APPROVAL",
      targetId: data.id,
      metadata: { actionType: data.actionType, targetId: data.targetId },
    });

    revalidatePath("/[locale]/admin/approvals", "layout");
    revalidatePath("/[locale]/admin/dashboard", "page");
    if (affectedOrderId) {
      revalidatePath("/[locale]/admin/orders", "page");
      revalidatePath("/[locale]/admin/orders/[id]", "page");
      revalidatePath("/[locale]/admin/inventory", "layout");
    }
    if (touchedPromotions) {
      revalidatePath("/[locale]/admin/vouchers", "layout");
      revalidatePath("/[locale]/admin/sale-events", "layout");
    }
    if (touchedReturnTicket) {
      revalidatePath("/[locale]/admin/returns", "page");
    }

    return { success: true, data };
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_CHANGED_RETRY") {
      return { success: false, error: "ORDER_CHANGED_RETRY" };
    }
    console.error("Lỗi Action reviewApprovalRequestAction:", error);
    return { success: false, error: "APPROVAL_REVIEW_FAILED" };
  }
}

/** Ghi nhận khoản hoàn đã thực chi sau khi được phê duyệt. */
export async function executeApprovedRefundAction(raw: z.input<typeof executeRefundSchema>) {
  const auth = await authorizeAdminAction(ADMIN_ACTION_ACCESS.reviewApproval);
  if (!auth.success) return auth;
  const input = parseActionInput(executeRefundSchema, raw);
  if (!input.success) return input;
  try {
    const ipAddress = await getAuditIpAddress();
    const result = await prisma.$transaction(async (tx) => {
      const reference = await tx.approvalRequest.findUnique({ where: { id: input.data.requestId }, select: { targetId: true } });
      if (!reference?.targetId) return { success: false as const, error: "APPROVAL_NOT_FOUND" };
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${reference.targetId} FOR UPDATE`;
      const request = await tx.approvalRequest.findUnique({ where: { id: input.data.requestId } });
      if (!request || request.status !== "APPROVED" || request.actionType !== "REFUND" || request.executedAt) return { success: false as const, error: "APPROVAL_ALREADY_PROCESSED" };
      const order = await tx.order.findUnique({ where: { id: reference.targetId }, select: { id: true, totalAmount: true, paidAmount: true, orderStatus: true } });
      if (!order) return { success: false as const, error: "ORDER_NOT_FOUND" };
      const amount = readPayloadMoney(request.payload, "amount");
      if (!amount || order.paidAmount.lt(amount)) return { success: false as const, error: "REFUND_EXCEEDS_PAID" };
      const ticketId = readPayloadString(request.payload, "returnTicketId");
      if (ticketId) {
        const ticket = await tx.returnTicket.findUnique({ where: { id: ticketId }, select: { orderId: true, status: true } });
        if (!ticket || ticket.orderId !== order.id || ticket.status !== "READY") return { success: false as const, error: "RETURN_TICKET_INVALID_TRANSITION" };
      }
      const updated = await tx.approvalRequest.updateMany({ where: { id: request.id, status: "APPROVED", executedAt: null }, data: { executedAt: new Date() } });
      if (updated.count !== 1) return { success: false as const, error: "APPROVAL_ALREADY_PROCESSED" };
      const nextPaid = toVnd(order.paidAmount) - amount;
      await tx.orderPaymentEntry.create({ data: { orderId: order.id, kind: "REFUND", amount, source: "APPROVAL_REFUND", reference: request.id, note: request.description, recordedById: auth.user.id } });
      await tx.order.update({ where: { id: order.id }, data: {
        paidAmount: nextPaid, paymentStatus: resolvePaymentStatus(nextPaid, toVnd(order.totalAmount), nextPaid === 0),
        ...(nextPaid === 0 && order.orderStatus === "DELIVERED" ? { orderStatus: "REFUNDED" } : {}),
      } });
      if (ticketId) await tx.returnTicket.update({ where: { id: ticketId }, data: { status: "DONE", events: { create: { kind: "DONE", note: request.description, actorId: auth.user.id, actorName: auth.user.name || auth.user.email || "Admin" } } } });
      await tx.auditLog.create({ data: { actorId: auth.user.id, action: "ORDER_REFUND_EXECUTED", targetType: "ORDER", targetId: order.id, metadata: { approvalId: request.id, amount }, ipAddress } });
      return { success: true as const };
    });
    if (!result.success) return result;
    revalidatePath("/[locale]/admin/orders", "page");
    revalidatePath("/[locale]/admin/orders/[id]", "page");
    revalidatePath("/[locale]/admin/approvals", "layout");
    revalidatePath("/[locale]/admin/dashboard", "page");
    revalidatePath("/[locale]/admin/returns", "page");
    return result;
  } catch (error) {
    console.error("Lỗi executeApprovedRefundAction:", error);
    return { success: false as const, error: "APPROVAL_REVIEW_FAILED" };
  }
}

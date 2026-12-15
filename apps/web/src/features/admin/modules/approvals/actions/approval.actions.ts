"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { type ApprovalStatus, type PaymentStatus, type Prisma } from "@repo/db";
import { toVnd } from "@repo/shared";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_ACTION_ACCESS, canAccess } from "../../../core/session/permissions";
import { getApprovalRequestsQuery } from "../queries/approval.queries";
import { listApprovalsSchema, reviewApprovalSchema } from "../schemas/approval.schemas";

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
    const data = await getApprovalRequestsQuery(statuses, view === "mine" ? auth.user.id : undefined);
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
        refundAmount = readPayloadMoney(existing.payload, "amount") ?? paid;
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
          rejectReason: input.status === "REJECTED" ? input.rejectReason : null,
        },
      });
      if (updated.count !== 1) return { success: false as const, error: "APPROVAL_ALREADY_PROCESSED" };

      let touchedPromotions = false;
      let touchedReturnTicket = false;

      // ─── 1. Thực thi Hủy đơn ──────────────────────────────────────────────
      if (orderAction === "CANCEL_ORDER" && order) {
        await tx.order.update({
          where: { id: order.id, orderStatus: order.orderStatus, paidAmount: order.paidAmount },
          data: {
            orderStatus: "CANCELLED",
            stockReserved: false,
            stockReleasedAt: order.stockReserved ? new Date() : null,
          },
        });

        // Hoàn tồn kho SKU may sẵn
        if (order.stockReserved) {
          for (const item of order.items) {
            if (item.isCustomFit || !item.variantId) continue;
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }

        // Hoàn lại 1 lượt sử dụng coupon (nếu đơn có gắn voucher)
        if (order.voucherId) {
          await tx.voucher.updateMany({
            where: { id: order.voucherId, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
          touchedPromotions = true;
        }

        // Hoàn lại suất sale đã bán cho từng sản phẩm (nếu có gắn SaleEvent)
        for (const item of order.items) {
          if (!item.saleEventId) continue;
          await tx.saleEventProduct.updateMany({
            where: {
              saleEventId: item.saleEventId,
              productId: item.productId,
              sold: { gte: item.quantity },
            },
            data: { sold: { decrement: item.quantity } },
          });
          touchedPromotions = true;
        }
      }

      // ─── 2. Thực thi Hoàn tiền ────────────────────────────────────────────
      if (orderAction === "REFUND" && order && refundAmount > 0) {
        const paid = toVnd(order.paidAmount);
        const total = toVnd(order.totalAmount);
        const nextPaid = Math.max(0, paid - refundAmount);
        const refundedFull = nextPaid === 0;

        await tx.orderPaymentEntry.create({
          data: {
            orderId: order.id,
            kind: "REFUND",
            amount: refundAmount,
            source: "APPROVAL_REFUND",
            reference: existing.id,
            note: existing.description,
            recordedById: auth.user.id,
          },
        });

        await tx.order.update({
          where: { id: order.id, paidAmount: order.paidAmount },
          data: {
            paidAmount: nextPaid,
            paymentStatus: resolvePaymentStatus(nextPaid, total, refundedFull),
            ...(refundedFull && order.orderStatus !== "CANCELLED" ? { orderStatus: "REFUNDED" } : {}),
          },
        });

        // Nếu yêu cầu hoàn tiền xuất phát từ phiếu Bảo hành & hoàn trả → tự động chốt phiếu sang DONE
        const returnTicketId = readPayloadString(existing.payload, "returnTicketId");
        if (returnTicketId) {
          const ticket = await tx.returnTicket.findUnique({
            where: { id: returnTicketId },
            select: { id: true, status: true },
          });
          if (ticket && ticket.status !== "DONE" && ticket.status !== "REJECTED") {
            await tx.returnTicket.update({
              where: { id: ticket.id },
              data: {
                status: "DONE",
                events: {
                  create: {
                    kind: "DONE",
                    note: existing.description,
                    actorId: auth.user.id,
                    actorName: auth.user.name || auth.user.email || "Admin",
                  },
                },
              },
            });
            touchedReturnTicket = true;
          }
        }
      }

      // ─── 3. Thực thi Giảm giá tay ─────────────────────────────────────────
      if (orderAction === "MANUAL_DISCOUNT" && order && manualDiscountAmount > 0) {
        const paid = toVnd(order.paidAmount);
        const nextDiscount = toVnd(order.discountAmount) + manualDiscountAmount;
        const nextTotal = toVnd(order.totalAmount) - manualDiscountAmount;

        await tx.order.update({
          where: { id: order.id, totalAmount: order.totalAmount },
          data: {
            discountAmount: nextDiscount,
            totalAmount: nextTotal,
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
    console.error("Lỗi Action reviewApprovalRequestAction:", error);
    return { success: false, error: "APPROVAL_REVIEW_FAILED" };
  }
}

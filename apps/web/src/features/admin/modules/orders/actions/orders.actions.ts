"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { OPEN_APPROVAL_WHERE, Prisma } from "@repo/db";
import { toVnd } from "@repo/shared";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { advanceOrderSchema, recordOrderPaymentSchema, requestOrderApprovalSchema } from "../schemas/orders.schemas";
import { canPack, nextOrderStatus, resolvePaymentStatus } from "../utils/orderFlow";

function revalidateOrder(_orderId: string) {
  revalidatePath("/[locale]/admin/orders", "page");
  revalidatePath("/[locale]/admin/orders/[id]", "page");
  revalidatePath("/[locale]/admin/dashboard", "page");
}

/**
 * Chuyển đơn sang bước kế tiếp của vòng đời (xác nhận → đóng gói → giao → đã giao).
 * Chỉ nhận đúng bước kế theo `nextOrderStatus`; đơn may đo chỉ đóng gói khi mọi món đã xong xưởng.
 */
export async function advanceOrderAction(raw: z.input<typeof advanceOrderSchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_ORDERS" });
  if (!auth.success) return auth;
  const input = parseActionInput(advanceOrderSchema, raw);
  if (!input.success) return input;
  const { orderId, status } = input.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { orderStatus: true, updatedAt: true, paidAmount: true, depositAmount: true, items: { select: { isCustomFit: true, tailoringStatus: true, variantId: true } } },
    });
    if (!order) return { success: false as const, error: "ORDER_NOT_FOUND" };
    const workshopDone = canPack(order.items.filter((item) => item.isCustomFit).map((item) => item.tailoringStatus));
    if (status === "READY_TO_SHIP" && !workshopDone) return { success: false as const, error: "ORDER_TAILORING_NOT_DONE" };
    if (nextOrderStatus(order.orderStatus, workshopDone) !== status) {
      return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
    }

    if (status !== "DELIVERED" && order.paidAmount.lt(order.depositAmount)) {
      return { success: false as const, error: "ORDER_PREPAYMENT_REQUIRED" };
    }
    const pendingCancellation = await tx.approvalRequest.findFirst({ where: { targetId: orderId, ...OPEN_APPROVAL_WHERE, actionType: { in: ["CANCEL_ORDER", "REFUND"] } }, select: { id: true } });
    if (pendingCancellation) return { success: false as const, error: "APPROVAL_ALREADY_PENDING" };
    if (status === "SHIPPING") {
      const variantIds = order.items.flatMap((item) => item.variantId && !item.isCustomFit ? [item.variantId] : []);
      if (variantIds.length) await tx.$queryRaw`SELECT "id" FROM "ProductVariant" WHERE "id" IN (${Prisma.join(variantIds)}) ORDER BY "id" FOR UPDATE`;
    }
    const updated = await tx.order.updateMany({
      where: { id: orderId, orderStatus: order.orderStatus, updatedAt: order.updatedAt },
      data: { orderStatus: status, ...(status === "CONFIRMED" ? { reservationExpiresAt: null } : {}), ...(status === "SHIPPING" ? { stockReserved: false } : {}) },
    });
    if (updated.count !== 1) return { success: false as const, error: "ORDER_CHANGED_RETRY" };
    return { success: true as const, previousStatus: order.orderStatus };
    });
    if (!result.success) return result;
    await recordAudit({
      actorId: auth.user.id,
      action: "ORDER_STATUS_CHANGED",
      targetType: "ORDER",
      targetId: orderId,
      metadata: { from: result.previousStatus, to: status },
    });
    revalidateOrder(orderId);
    return { success: true as const, data: { orderStatus: status } };
  } catch (error) {
    console.error("Lỗi advanceOrderAction:", error);
    return { success: false as const, error: "ORDER_STATUS_UPDATE_FAILED" };
  }
}

/**
 * Ghi nhận tiền đã nhận (đối soát chuyển khoản theo nội dung THIENCANH <mã>, hoặc thu COD) —
 * cộng vào `paidAmount`, không vượt tổng đơn; trạng thái thanh toán tự suy ra.
 */
export async function recordOrderPaymentAction(raw: z.input<typeof recordOrderPaymentSchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_ORDERS" });
  if (!auth.success) return auth;
  const input = parseActionInput(recordOrderPaymentSchema, raw);
  if (!input.success) return input;
  const { orderId, requestId, amount, note } = input.data;

  try {
    const entryKey = { source: "MANUAL", reference: requestId };
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        select: { totalAmount: true, paidAmount: true, paymentStatus: true, orderStatus: true },
      });
      if (!order) return { success: false as const, error: "ORDER_NOT_FOUND" };
      const existing = await tx.orderPaymentEntry.findUnique({ where: { source_reference: entryKey } });
      if (existing) {
        if (existing.orderId !== orderId || !existing.amount.eq(amount) || existing.note !== (note || null)) {
          return { success: false as const, error: "ORDER_CHANGED_RETRY" };
        }
        return { success: true as const, data: { paidAmount: toVnd(order.paidAmount), paymentStatus: order.paymentStatus } };
      }
      if (order.orderStatus === "CANCELLED" || order.orderStatus === "REFUNDED") {
        return { success: false as const, error: "ORDER_CLOSED" };
      }
      const total = toVnd(order.totalAmount);
      const before = toVnd(order.paidAmount);
      if (before + amount > total) return { success: false as const, error: "ORDER_PAYMENT_EXCEEDS_TOTAL" };

      const paid = before + amount;
      const paymentStatus = resolvePaymentStatus(paid, total, order.paymentStatus);
      const updated = await tx.order.updateMany({
        where: { id: orderId, paidAmount: order.paidAmount, totalAmount: order.totalAmount, orderStatus: order.orderStatus },
        data: { paidAmount: paid, paymentStatus, reservationExpiresAt: null },
      });
      if (updated.count !== 1) return { success: false as const, error: "ORDER_CHANGED_RETRY" };
      await tx.orderPaymentEntry.create({
        data: { ...entryKey, orderId, kind: "RECEIPT", amount, note: note || null, recordedById: auth.user.id },
      });
      return { success: true as const, data: { paidAmount: paid, paymentStatus }, before };
    });
    if (!result.success) return result;
    if (result.before !== undefined) {
      await recordAudit({
        actorId: auth.user.id,
        action: "ORDER_PAYMENT_RECORDED",
        targetType: "ORDER",
        targetId: orderId,
        metadata: { amount, before: result.before, after: result.data.paidAmount, note: note || null },
      });
    }
    revalidateOrder(orderId);
    return { success: true as const, data: result.data };
  } catch (error) {
    console.error("Lỗi recordOrderPaymentAction:", error);
    return { success: false as const, error: "PAYMENT_STATUS_UPDATE_FAILED" };
  }
}

/**
 * Gửi yêu cầu phê duyệt hủy đơn / hoàn tiền / giảm giá tay — duyệt xong hệ thống tự thực thi.
 * Mỗi đơn chỉ một yêu cầu đang chờ cho cùng loại.
 */
export async function requestOrderApprovalAction(raw: z.input<typeof requestOrderApprovalSchema>) {
  const auth = await authorizeAdminAction({ permission: "MANAGE_ORDERS" });
  if (!auth.success) return auth;
  const parsed = parseActionInput(requestOrderApprovalSchema, raw);
  if (!parsed.success) return parsed;
  const params = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${params.orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id: params.orderId }, select: { orderStatus: true, paidAmount: true, totalAmount: true, orderNumber: true } });
      if (!order) return { success: false as const, error: "ORDER_NOT_FOUND" };
      if (order.orderStatus === "CANCELLED" || order.orderStatus === "REFUNDED") return { success: false as const, error: "ORDER_CLOSED" };
      if (params.actionType === "CANCEL_ORDER") {
        if (["SHIPPING", "DELIVERED"].includes(order.orderStatus)) return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
        if (order.paidAmount.gt(0)) return { success: false as const, error: "ORDER_CANCEL_REQUIRES_REFUND" };
      } else if (params.actionType === "REFUND" && order.paidAmount.lt(params.payload.amount)) {
        return { success: false as const, error: "REFUND_EXCEEDS_PAID" };
      } else if (params.actionType === "MANUAL_DISCOUNT" && order.totalAmount.minus(order.paidAmount).lt(params.payload.amount)) {
        return { success: false as const, error: "MANUAL_DISCOUNT_EXCEEDS_REMAINING" };
      }
      const duplicate = await tx.approvalRequest.findFirst({ where: { ...OPEN_APPROVAL_WHERE, targetId: params.orderId }, select: { id: true } });
      if (duplicate) return { success: false as const, error: "APPROVAL_ALREADY_PENDING" };
      const approval = await tx.approvalRequest.create({
        data: {
          actionType: params.actionType,
          targetId: params.orderId,
          description: params.description,
          payload: { orderId: params.orderId, orderNumber: order.orderNumber, ...(params.actionType !== "CANCEL_ORDER" ? { amount: params.payload.amount } : {}) },
          requestedById: auth.user.id,
        },
        select: { id: true },
      });
      return { success: true as const, data: { approvalId: approval.id } };
    });
    if (!result.success) return result;

    revalidatePath("/[locale]/admin/approvals", "layout");
    revalidateOrder(params.orderId);
    return result;
  } catch (error) {
    console.error("Lỗi requestOrderApprovalAction:", error);
    return { success: false as const, error: "APPROVAL_CREATE_FAILED" };
  }
}

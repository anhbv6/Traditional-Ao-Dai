"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { OPEN_APPROVAL_WHERE } from "@repo/db";
import { toVnd } from "@repo/shared";
import { tailoringTransitionError } from "@repo/shared/orders";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { updateTailoringStatusSchema } from "../schemas/tailoring.schemas";

/**
 * Chuyển công đoạn một món may đo và ghi TailoringLog (thợ = người đang đăng nhập).
 * - Đơn đã hủy / hoàn tiền: chỉ cho lùi về chờ vải (dừng may).
 * - Đơn chưa xác nhận (PENDING): chặn chuyển công đoạn cho tới khi đơn được xác nhận.
 * - Đơn đã đóng gói / giao: không đổi công đoạn xưởng.
 * - Món đầu tiên rời "chờ vải" khi đơn đang CONFIRMED → đơn chuyển IN_PRODUCTION.
 */
export async function updateTailoringStatusAction(raw: z.input<typeof updateTailoringStatusSchema>) {
  const auth = await authorizeAdminAction({ permission: "UPDATE_TAILORING" });
  if (!auth.success) return auth;
  const parsed = parseActionInput(updateTailoringStatusSchema, raw);
  if (!parsed.success) return parsed;
  const { orderItemId, status, note, images } = parsed.data;

  try {
    const reference = await prisma.orderItem.findUnique({
      where: { id: orderItemId },
      select: { orderId: true },
    });
    if (!reference) return { success: false as const, error: "TAILORING_ITEM_NOT_FOUND" };
    const cleanImages = images ?? [];
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${reference.orderId} FOR UPDATE`;
      const item = await tx.orderItem.findUnique({
        where: { id: orderItemId },
        select: { id: true, isCustomFit: true, orderId: true, tailoringStatus: true, order: { select: { orderStatus: true, paidAmount: true, depositAmount: true } } },
      });
      if (!item || !item.isCustomFit) return { success: false as const, error: "TAILORING_ITEM_NOT_FOUND" };
      const { orderStatus, paidAmount, depositAmount } = item.order;
      const error = tailoringTransitionError(orderStatus, toVnd(paidAmount), toVnd(depositAmount), item.tailoringStatus, status, note);
      if (error) return { success: false as const, error };
      const pendingCancellation = await tx.approvalRequest.findFirst({ where: { targetId: item.orderId, ...OPEN_APPROVAL_WHERE, actionType: { in: ["CANCEL_ORDER", "REFUND"] } }, select: { id: true } });
      if (pendingCancellation) return { success: false as const, error: "APPROVAL_ALREADY_PENDING" };
      const startsProduction = status !== "WAITING_FABRIC" && orderStatus === "CONFIRMED";
      const nextOrderStatus = startsProduction ? "IN_PRODUCTION" : orderStatus;
      await tx.order.update({
        where: { id: item.orderId },
        data: { orderStatus: nextOrderStatus },
      });
      await tx.orderItem.update({ where: { id: orderItemId }, data: { tailoringStatus: status } });
      const log = await tx.tailoringLog.create({
        data: {
          orderId: item.orderId,
          orderItemId,
          status,
          staffId: auth.user.id,
          note: note || null,
          images: cleanImages,
        },
        select: { id: true, createdAt: true },
      });
      return { success: true as const, log, orderStatus: nextOrderStatus };
    });
    if (!result.success) return result;

    revalidatePath("/[locale]/admin/tailoring", "page");
    revalidatePath("/[locale]/admin/tailoring/[orderId]", "page");
    revalidatePath("/[locale]/admin/orders", "page");
    revalidatePath("/[locale]/admin/dashboard", "page");

    return {
      success: true as const,
      data: {
        logId: result.log.id,
        createdAt: result.log.createdAt.toISOString(),
        staffName: auth.user.name ?? auth.user.email ?? null,
        images: cleanImages,
        orderStatus: result.orderStatus,
      },
    };
  } catch (error) {
    console.error("Lỗi updateTailoringStatusAction:", error);
    return { success: false as const, error: "TAILORING_UPDATE_FAILED" };
  }
}

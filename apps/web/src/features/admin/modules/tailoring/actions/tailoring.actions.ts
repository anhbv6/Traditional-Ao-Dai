"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { updateTailoringStatusSchema } from "../schemas/tailoring.schemas";

const POST_WORKSHOP_STATUSES = new Set(["READY_TO_SHIP", "SHIPPING", "DELIVERED"]);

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
    const item = await prisma.orderItem.findUnique({
      where: { id: orderItemId },
      select: { id: true, isCustomFit: true, orderId: true, order: { select: { orderStatus: true, paidAmount: true, depositAmount: true } } },
    });
    if (!item || !item.isCustomFit) return { success: false as const, error: "TAILORING_ITEM_NOT_FOUND" };

    const { orderStatus } = item.order;
    const cancelled = orderStatus === "CANCELLED" || orderStatus === "REFUNDED";
    if (cancelled && status !== "WAITING_FABRIC") {
      return { success: false as const, error: "TAILORING_ORDER_CANCELLED" };
    }
    if (orderStatus === "PENDING") {
      return { success: false as const, error: "TAILORING_ORDER_UNCONFIRMED" };
    }
    if (POST_WORKSHOP_STATUSES.has(orderStatus)) {
      return { success: false as const, error: "TAILORING_ORDER_SHIPPED" };
    }
    if (status !== "WAITING_FABRIC" && item.order.paidAmount.lt(item.order.depositAmount)) {
      return { success: false as const, error: "ORDER_PREPAYMENT_REQUIRED" };
    }

    const startsProduction = status !== "WAITING_FABRIC" && orderStatus === "CONFIRMED";
    const cleanImages = images ?? [];

    const log = await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: item.orderId, orderStatus, paidAmount: item.order.paidAmount, depositAmount: item.order.depositAmount },
        data: { orderStatus: startsProduction ? "IN_PRODUCTION" : orderStatus },
      });
      await tx.orderItem.update({ where: { id: orderItemId }, data: { tailoringStatus: status } });
      return tx.tailoringLog.create({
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
    });

    revalidatePath("/admin/tailoring");
    revalidatePath(`/admin/tailoring/${item.orderId}`);
    revalidatePath("/admin/orders");
    revalidatePath("/admin/dashboard");

    return {
      success: true as const,
      data: {
        logId: log.id,
        createdAt: log.createdAt.toISOString(),
        staffName: auth.user.name ?? auth.user.email ?? null,
        images: cleanImages,
        orderStatus: startsProduction ? ("IN_PRODUCTION" as const) : orderStatus,
      },
    };
  } catch (error) {
    console.error("Lỗi updateTailoringStatusAction:", error);
    return { success: false as const, error: "TAILORING_UPDATE_FAILED" };
  }
}

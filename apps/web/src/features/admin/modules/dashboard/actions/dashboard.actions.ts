"use server";

import { OPEN_APPROVAL_WHERE, type OrderStatus, type TailoringStatus } from "@repo/db";
import { toVnd } from "@repo/shared";
import { TAILORING_STATUSES, tailoringTransitionError } from "@repo/shared/orders";
import { revalidatePath, updateTag } from "next/cache";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_ACTION_ACCESS, canAccess } from "../../../core/session/permissions";
import { type PipelineStage } from "../types/dashboard.types";
import { PIPELINE_STAGE_PERMISSION } from "../utils/pipeline";
import {
  getDashboardActionQueueQuery,
  getDashboardKpisQuery,
  getLowFabricsQuery,
  getPipelineQuery,
  getTodayAppointmentsQuery,
} from "../queries/dashboard.queries";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { hideFabricProductSchema, moveOrderStageSchema } from "../schemas/dashboard.schemas";

/** Trạng thái đơn + công đoạn áo khi chuyển đơn sang một cột (bỏ trống tailoringStatus = giữ công đoạn hiện tại) */
const STAGE_TRANSITIONS: Partial<Record<PipelineStage, { orderStatus: OrderStatus; tailoringStatus?: TailoringStatus }>> = {
  cutting: { orderStatus: "CONFIRMED" },
  sewing: { orderStatus: "IN_PRODUCTION", tailoringStatus: "FABRIC_CUTTING" },
  fitting: { orderStatus: "IN_PRODUCTION", tailoringStatus: "FITTING_IRONING" },
  delivery: { orderStatus: "IN_PRODUCTION", tailoringStatus: "COMPLETED" },
};

/**
 * Server Action: 4 nhóm chỉ số vận hành — nhóm không có quyền trả null
 */
export async function getDashboardKpisAction() {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  try {
    const data = await getDashboardKpisQuery({
      reports: canAccess(auth.user, ADMIN_ACTION_ACCESS.viewReports),
      tailoring: canAccess(auth.user, ADMIN_ACTION_ACCESS.updateTailoring),
      orders: canAccess(auth.user, ADMIN_ACTION_ACCESS.manageOrders),
    });
    return { success: true as const, data };
  } catch (error) {
    console.error("Lỗi Action getDashboardKpisAction:", error);
    return { success: false as const, error: "DASHBOARD_STATS_FAILED" };
  }
}

/**
 * Server Action: Các đơn may đo đang mở cho bảng điều phối (Kanban)
 */
export async function getPipelineAction() {
  const auth = await authorizeAdminAction(ADMIN_ACTION_ACCESS.viewDashboardOrders);
  if (!auth.success) return auth;

  try {
    return { success: true as const, data: await getPipelineQuery() };
  } catch (error) {
    console.error("Lỗi Action getPipelineAction:", error);
    return { success: false as const, error: "ORDER_LIST_FAILED" };
  }
}

/**
 * Server Action: Chuyển đơn sang cột Kanban — cập nhật trạng thái đơn, công đoạn áo may đo và ghi nhật ký may
 */
export async function moveOrderStageAction(orderId: string, stage: PipelineStage) {
  // Xác thực phiên quản trị trước, kiểm tra input, rồi mới đối chiếu quyền theo cột đích
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;
  const input = parseActionInput(moveOrderStageSchema, { orderId, stage });
  if (!input.success) return input;
  if (!canAccess(auth.user, PIPELINE_STAGE_PERMISSION[input.data.stage])) {
    return { success: false as const, error: "STAFF_PERMISSION_DENIED" };
  }

  try {
    const target = STAGE_TRANSITIONS[stage];
    if (!target) return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        select: { orderStatus: true, paidAmount: true, depositAmount: true, items: { where: { isCustomFit: true }, select: { id: true, tailoringStatus: true } } },
      });
      if (!order) return { success: false as const, error: "ORDER_NOT_FOUND" };
      if (!order.items.length) return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
      const pendingCancellation = await tx.approvalRequest.findFirst({ where: { targetId: orderId, ...OPEN_APPROVAL_WHERE, actionType: { in: ["CANCEL_ORDER", "REFUND"] } }, select: { id: true } });
      if (pendingCancellation) return { success: false as const, error: "APPROVAL_ALREADY_PENDING" };
      const paid = toVnd(order.paidAmount);
      const deposit = toVnd(order.depositAmount);
      if (paid < deposit) return { success: false as const, error: "ORDER_PREPAYMENT_REQUIRED" };
      const nextStatus = target.tailoringStatus;
      if (!nextStatus && order.orderStatus !== "PENDING") return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
      if (nextStatus && order.orderStatus !== "CONFIRMED" && order.orderStatus !== "IN_PRODUCTION") return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
      const changedItems = nextStatus ? order.items.filter((item) => TAILORING_STATUSES.indexOf(item.tailoringStatus) < TAILORING_STATUSES.indexOf(nextStatus)) : [];
      if (nextStatus && !changedItems.length) return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
      if (nextStatus) {
        for (const item of changedItems) {
          const error = tailoringTransitionError(order.orderStatus, paid, deposit, item.tailoringStatus, nextStatus);
          if (error) return { success: false as const, error };
        }
        for (const item of changedItems) {
          await tx.orderItem.update({ where: { id: item.id }, data: { tailoringStatus: nextStatus } });
          await tx.tailoringLog.create({ data: { orderId, orderItemId: item.id, status: nextStatus, staffId: auth.user.id } });
        }
      }
      await tx.order.update({ where: { id: orderId }, data: { orderStatus: target.orderStatus, ...(target.orderStatus === "CONFIRMED" ? { reservationExpiresAt: null } : {}) } });
      return { success: true as const, previousStatus: order.orderStatus };
    });
    if (!result.success) return result;
    if (result.previousStatus !== target.orderStatus) {
      await recordAudit({ actorId: auth.user.id, action: "ORDER_STATUS_CHANGED", targetType: "ORDER", targetId: orderId, metadata: { from: result.previousStatus, to: target.orderStatus } });
    }

    revalidatePath("/[locale]/admin/orders", "page");
    revalidatePath("/[locale]/admin/tailoring", "page");
    revalidatePath("/[locale]/admin/dashboard", "page");
    return { success: true as const };
  } catch (error) {
    console.error("Lỗi Action moveOrderStageAction:", error);
    return { success: false as const, error: "ORDER_STATUS_UPDATE_FAILED" };
  }
}

/**
 * Server Action: Lịch hẹn tại tiệm trong hôm nay (chứa thông tin liên hệ khách — yêu cầu quyền quản lý đơn hàng)
 */
export async function getTodayAppointmentsAction() {
  const auth = await authorizeAdminAction(ADMIN_ACTION_ACCESS.manageOrders);
  if (!auth.success) return auth;

  try {
    return { success: true as const, data: await getTodayAppointmentsQuery() };
  } catch (error) {
    console.error("Lỗi Action getTodayAppointmentsAction:", error);
    return { success: false as const, error: "APPOINTMENT_LIST_FAILED" };
  }
}

/**
 * Server Action: Cây vải sắp hết (dưới ngưỡng mét cảnh báo)
 */
export async function getLowFabricsAction() {
  const auth = await authorizeAdminAction(ADMIN_ACTION_ACCESS.manageInventory);
  if (!auth.success) return auth;

  try {
    return { success: true as const, data: await getLowFabricsQuery() };
  } catch (error) {
    console.error("Lỗi Action getLowFabricsAction:", error);
    return { success: false as const, error: "INVENTORY_LIST_FAILED" };
  }
}

/**
 * Server Action: Ẩn sản phẩm may từ cây vải sắp hết khỏi web (khách không đặt thêm được)
 */
export async function hideFabricProductAction(productId: string) {
  const auth = await authorizeAdminAction(ADMIN_ACTION_ACCESS.manageInventory);
  if (!auth.success) return auth;

  const input = parseActionInput(hideFabricProductSchema, { productId });
  if (!input.success) return input;

  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, code: true, name: true },
    });
    if (!product) return { success: false as const, error: "PRODUCT_NOT_FOUND" };

    await prisma.product.update({ where: { id: productId }, data: { isActive: false } });
    await recordAudit({
      actorId: auth.user.id,
      action: "PRODUCT_HIDDEN_FROM_FABRIC",
      targetType: "PRODUCT",
      targetId: productId,
      metadata: { code: product.code, name: product.name, isVisible: false, source: "DASHBOARD" },
    });
    revalidatePath("/[locale]/admin/products", "page");
    revalidatePath("/[locale]/admin/products/[id]", "page");
    revalidatePath("/[locale]/admin/inventory/fabrics", "page");
    revalidatePath("/[locale]/admin/dashboard", "page");
    updateTag("catalog");
    revalidatePath("/vi/products");
    revalidatePath("/en/products");
    return { success: true as const };
  } catch (error) {
    console.error("Lỗi Action hideFabricProductAction:", error);
    return { success: false as const, error: "PRODUCT_UPDATE_FAILED" };
  }
}

/**
 * Server Action: Số lượng các đầu việc cần xử lý ngay theo quyền của người dùng
 */
export async function getDashboardActionQueueAction() {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  try {
    const data = await getDashboardActionQueueQuery({
      orders: canAccess(auth.user, { permission: "MANAGE_ORDERS" }),
      approvals: canAccess(auth.user, ADMIN_ACTION_ACCESS.reviewApproval),
      inventory: canAccess(auth.user, ADMIN_ACTION_ACCESS.manageInventory),
      reviews: canAccess(auth.user, { anyOf: ["MANAGE_ORDERS", "MANAGE_CONTENT"] }),
    });
    return { success: true as const, data };
  } catch (error) {
    console.error("Lỗi Action getDashboardActionQueueAction:", error);
    return { success: false as const, error: "DASHBOARD_STATS_FAILED" };
  }
}

"use server";

import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_ACTION_ACCESS, canAccess } from "../../../core/session/permissions";
import { type ApprovalStatus } from "@repo/db";
import { getApprovalRequestsQuery } from "../queries/approval.queries";
import { type z } from "zod";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { revalidatePath } from "next/cache";
import { listApprovalsSchema, reviewApprovalSchema } from "../schemas/approval.schemas";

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
 * Server Action: Admin phê duyệt hoặc từ chối yêu cầu của Staff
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
        return {
          success: false as const,
          error: "APPROVAL_NOT_FOUND",
        };
      }

      if (existing.status !== "PENDING") {
        return {
          success: false as const,
          error: "APPROVAL_ALREADY_PROCESSED",
        };
      }

      if (input.status === "APPROVED" && ["REFUND", "MANUAL_DISCOUNT"].includes(existing.actionType)) {
        return { success: false as const, error: "ORDER_APPROVAL_NOT_IMPLEMENTED" };
      }

      const cancellation = input.status === "APPROVED" && existing.actionType === "CANCEL_ORDER";
      const order = cancellation && existing.targetId
        ? await tx.order.findUnique({
            where: { id: existing.targetId },
            select: {
              id: true, orderStatus: true, paidAmount: true, stockReserved: true,
              items: { where: { isCustomFit: false }, select: { variantId: true, quantity: true }, orderBy: { variantId: "asc" } },
            },
          })
        : null;
      if (cancellation) {
        if (!order) return { success: false as const, error: "ORDER_NOT_FOUND" };
        if (["SHIPPING", "DELIVERED", "CANCELLED", "REFUNDED"].includes(order.orderStatus)) {
          return { success: false as const, error: "ORDER_STATUS_TRANSITION_INVALID" };
        }
        if (order.paidAmount.gt(0)) return { success: false as const, error: "ORDER_CANCEL_REQUIRES_REFUND" };
      }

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

      if (order) {
        await tx.order.update({
          where: { id: order.id, orderStatus: order.orderStatus, paidAmount: order.paidAmount },
          data: { orderStatus: "CANCELLED", stockReserved: false, stockReleasedAt: order.stockReserved ? new Date() : null },
        });
        if (order.stockReserved) {
          for (const item of order.items) {
            if (!item.variantId) continue;
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }

      const data = await tx.approvalRequest.findUniqueOrThrow({
        where: { id: input.requestId },
        include: {
          requestedBy: {
            select: { id: true, name: true, email: true },
          },
          reviewedBy: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      return { success: true as const, data, cancelledOrderId: order?.id };
    });
    if (!result.success) return result;
    const { data, cancelledOrderId } = result;

    await recordAudit({
      actorId: auth.user.id,
      action: input.status === "APPROVED" ? "APPROVAL_APPROVED" : "APPROVAL_REJECTED",
      targetType: "APPROVAL",
      targetId: data.id,
      metadata: { actionType: data.actionType, targetId: data.targetId },
    });
    if (cancelledOrderId) {
      revalidatePath("/[locale]/admin/orders", "page");
      revalidatePath("/[locale]/admin/orders/[id]", "page");
      revalidatePath("/[locale]/admin/inventory", "layout");
    }

    return {
      success: true,
      data,
    };
  } catch (error) {
    console.error("Lỗi Action reviewApprovalRequestAction:", error);
    return {
      success: false,
      error: "APPROVAL_REVIEW_FAILED",
    };
  }
}

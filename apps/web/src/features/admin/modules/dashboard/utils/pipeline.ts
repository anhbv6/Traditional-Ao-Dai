import { ADMIN_ACTION_ACCESS, type AdminAccessRule } from "../../../core/session/permissions";
import { type PipelineCard, type PipelineStage } from "../types/dashboard.types";

/**
 * Quyền cần có để chuyển đơn VÀO từng cột Kanban — dùng chung cho Server Action và ẩn/hiện nút trên UI.
 * Duyệt đơn / giao hàng là việc của bộ phận đơn hàng; các công đoạn giữa là việc của xưởng may.
 */
export const PIPELINE_STAGE_PERMISSION: Record<PipelineStage, AdminAccessRule> = {
  review: ADMIN_ACTION_ACCESS.manageOrders,
  cutting: ADMIN_ACTION_ACCESS.manageOrders,
  sewing: ADMIN_ACTION_ACCESS.updateTailoring,
  fitting: ADMIN_ACTION_ACCESS.updateTailoring,
  delivery: ADMIN_ACTION_ACCESS.updateTailoring,
};

/** Chỉ cho Kanban chuyển tới công đoạn kế tiếp đã đủ điều kiện. */
export function canMovePipelineCard(card: Pick<PipelineCard, "stage" | "tailoringStatus" | "paidAmount" | "depositAmount">, target: PipelineStage): boolean {
  if (card.paidAmount < card.depositAmount) return false;
  if (target === "cutting") return card.stage === "review";
  if (target === "sewing") return card.stage === "cutting" && ["WAITING_FABRIC", "NOT_APPLICABLE"].includes(card.tailoringStatus);
  if (target === "fitting") return card.stage === "sewing" && card.tailoringStatus === "EMBROIDERY_BEADING";
  return target === "delivery" && card.stage === "fitting" && card.tailoringStatus === "FITTING_IRONING";
}

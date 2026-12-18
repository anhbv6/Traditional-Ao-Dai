import { z } from "zod";
import { ADVANCE_STATUSES } from "../utils/orderFlow";

/** Chuyển đơn sang bước kế — server kiểm tra lại bằng `nextOrderStatus` (không nhảy cóc, không hủy ở đây) */
export const advanceOrderSchema = z.object({
  orderId: z.uuid(),
  status: z.enum(ADVANCE_STATUSES),
});

/** Ghi nhận tiền đã nhận (đối soát chuyển khoản / thu COD tay) — số nguyên VND dương */
export const recordOrderPaymentSchema = z.object({
  orderId: z.uuid(),
  requestId: z.uuid(),
  amount: z.number().int().positive().max(1_000_000_000),
  note: z.string().trim().max(200).optional(),
});

/** Tham số `requestOrderApprovalAction` — người gửi lấy từ phiên ở server, không nhận từ client */
const approvalBaseSchema = z.object({
  orderId: z.uuid(),
  description: z.string().trim().min(1).max(1000),
});
const approvalMoneySchema = z.object({ amount: z.number().int().positive().max(1_000_000_000), orderNumber: z.string().max(40).optional() });
export const requestOrderApprovalSchema = z.discriminatedUnion("actionType", [
  approvalBaseSchema.extend({ actionType: z.literal("CANCEL_ORDER") }),
  approvalBaseSchema.extend({ actionType: z.literal("REFUND"), payload: approvalMoneySchema }),
  approvalBaseSchema.extend({ actionType: z.literal("MANUAL_DISCOUNT"), payload: approvalMoneySchema }),
]);

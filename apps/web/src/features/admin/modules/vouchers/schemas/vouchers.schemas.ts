import { z } from "zod";
import { VOUCHER_CODE_REGEX } from "../utils/voucherRules";

/** Kiểm tra đúng định dạng YYYY-MM-DD và là ngày lịch có thật (tránh 2026-02-31, 2026-99-99) */
function isRealCalendarDay(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const dayNum = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, dayNum));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === dayNum;
}

const day = z.string().refine(isRealCalendarDay, "VOUCHER_INVALID_DATES");
const money = z.number().int().min(0).max(1_000_000_000);

/** Form soạn coupon — luật chéo trường (ngày, % / tiền, mức tối đa, giới hạn lượt) kiểm tra trong `superRefine` */
export const voucherFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .pipe(z.string().regex(VOUCHER_CODE_REGEX, "VOUCHER_CODE_INVALID")),
    description: z.string().trim().max(200),
    descriptionEn: z.string().trim().max(200).optional().default(""),
    discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
    value: z.number().positive("VOUCHER_INVALID_VALUE"),
    minOrderValue: money.nullable(),
    maxDiscount: money.positive("VOUCHER_INVALID_VALUE").nullable(),
    usageLimit: z.number().int().positive("VOUCHER_INVALID_LIMIT").max(1_000_000).nullable(),
    perCustomerLimit: z.number().int().positive("VOUCHER_INVALID_LIMIT").max(1_000).nullable(),
    excludeCustom: z.boolean(),
    startDay: day,
    endDay: day,
    isActive: z.boolean(),
  })
  .superRefine((input, ctx) => {
    if (input.endDay < input.startDay) ctx.addIssue({ code: "custom", path: ["endDay"], message: "VOUCHER_INVALID_DATES" });
    if (input.discountType === "PERCENTAGE" && input.value > 100) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "VOUCHER_INVALID_VALUE" });
    }
    if (input.discountType === "FIXED_AMOUNT" && (!Number.isInteger(input.value) || input.value > 1_000_000_000)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "VOUCHER_INVALID_VALUE" });
    }
    if (input.usageLimit !== null && input.perCustomerLimit !== null && input.perCustomerLimit > input.usageLimit) {
      ctx.addIssue({ code: "custom", path: ["perCustomerLimit"], message: "VOUCHER_INVALID_LIMIT" });
    }
  });

export const createVoucherSchema = voucherFormSchema;
export const updateVoucherSchema = z.object({ voucherId: z.uuid(), values: voucherFormSchema });
export const voucherIdSchema = z.object({ voucherId: z.uuid() });
export const toggleVoucherActiveSchema = z.object({ voucherId: z.uuid(), isActive: z.boolean() });

import * as z from "zod";
import { emailSchema, vietnamPhoneSchema } from "@repo/shared/validation";

/** Giới hạn ghi chú đơn hàng (ký tự) — đồng bộ maxLength của ô nhập */
export const ORDER_NOTES_MAX_LENGTH = 500;

/**
 * Bước 1 — thông tin giao hàng. Mã lỗi là KEY UPPER_SNAKE_CASE (dịch qua namespace `Errors`),
 * dùng chung validator `@repo/shared` để khớp Backend.
 * Ô SĐT dùng mask "0912 345 678" → bỏ khoảng trắng trước khi kiểm tra định dạng.
 */
export const shippingSchema = z.object({
  fullName: z.string().trim().min(1, "RECEIVER_NAME_REQUIRED"),
  phone: z
    .string()
    .trim()
    .min(1, "PHONE_REQUIRED")
    .transform((value) => value.replace(/\s+/g, ""))
    .pipe(vietnamPhoneSchema),
  email: z.string().trim().min(1, "EMAIL_REQUIRED").pipe(emailSchema),
  pickupLocationId: z.string(),
  provinceCode: z.string(),
  province: z.string().trim(),
  wardCode: z.string(),
  ward: z.string().trim(),
  address: z.string().trim().max(255),
  notes: z.string().trim().max(ORDER_NOTES_MAX_LENGTH),
  voucherCode: z.string().trim().max(30, "VOUCHER_CODE_INVALID").optional(),
}).superRefine((value, ctx) => {
  if (value.pickupLocationId) return;
  if (!value.provinceCode || !value.province) ctx.addIssue({ code: "custom", path: ["province"], message: "PROVINCE_NAME_REQUIRED" });
  if (!value.ward) ctx.addIssue({ code: "custom", path: ["ward"], message: "WARD_NAME_REQUIRED" });
  if (!value.address) ctx.addIssue({ code: "custom", path: ["address"], message: "ADDRESS_LINE_REQUIRED" });
});

export type ShippingFormInput = z.input<typeof shippingSchema>;
export type ShippingData = z.output<typeof shippingSchema>;

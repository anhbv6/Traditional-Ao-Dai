import {
  VOUCHER_CODE_REGEX,
  VOUCHER_STATES,
  computeVoucherDiscount,
  endReason,
  evaluateVoucherForOrder,
  normalizeVoucherCode,
  voucherState,
  type VoucherEndReason,
  type VoucherEvaluation,
  type VoucherRejectReason,
  type VoucherRule,
  type VoucherState,
} from "@repo/shared/promotions";

/*
 * Luật coupon dùng chung từ `@repo/shared/promotions` cho danh sách, màn soạn, dialog giả lập và Server Action.
 * Khi nối voucher vào thanh toán, server kiểm tra & tính giảm giá bằng đúng `evaluateVoucherForOrder`.
 */

export const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

export {
  VOUCHER_CODE_REGEX,
  VOUCHER_STATES,
  computeVoucherDiscount as computeDiscount,
  endReason,
  evaluateVoucherForOrder,
  normalizeVoucherCode,
  voucherState,
  type VoucherEndReason,
  type VoucherEvaluation,
  type VoucherRejectReason,
  type VoucherRule,
  type VoucherState,
};

/** Sinh mã gợi ý "THIENCANH-XXXX" (bỏ ký tự dễ nhầm O/0, I/1) */
export function suggestVoucherCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const suffix = Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  return `THIENCANH-${suffix}`;
}

/** YYYY-MM-DD theo giờ tiệm */
export function toShopDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** Ngày bắt đầu = 00:00, ngày kết thúc = 23:59:59 giờ tiệm */
export function dayToIso(day: string, edge: "start" | "end"): string {
  return new Date(`${day}T${edge === "start" ? "00:00:00" : "23:59:59"}+07:00`).toISOString();
}

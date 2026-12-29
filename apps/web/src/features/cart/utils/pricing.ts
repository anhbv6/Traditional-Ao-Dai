import { type ActiveDiscount, type CartItem, type CartTotals } from "../types/cart.types";

import { STANDARD_SHIPPING_FEE } from "@repo/shared/orders";

/** Phí vận chuyển tiêu chuẩn — cùng giá trị API dùng khi tính lại đơn */
export { STANDARD_SHIPPING_FEE };
/**
 * Số lượng tối đa cho một dòng giỏ hàng (chống đặt nhầm số lượng lớn).
 * Tồn kho thật phải được Backend kiểm tra lại khi tạo đơn.
 */
export const MAX_LINE_QUANTITY = 10;

/** Trang mở khi bấm vào một dòng giỏ hàng (sản phẩm thường → chi tiết; áo dài thiết kế riêng → `/custom`) */
export const getCartItemHref = (item: { slug: string; href?: string }) => item.href ?? `/products/${item.slug}`;

/**
 * Nhận diện thống nhất một dòng hàng may đo trong giỏ (thiết kế riêng, có số đo, hoặc chọn size may đo).
 * Dùng chung cho cảnh báo cọc 30–50% (không COD 100%) và tránh lặp nhãn "Size May đo · May đo".
 */
export function isCustomCartItem(
  item: Pick<CartItem, "size" | "measurements" | "measurementValues" | "bespoke">
): boolean {
  return Boolean(
    item.bespoke ||
      (item.measurements && Object.keys(item.measurements).length > 0) ||
      (item.measurementValues && Object.keys(item.measurementValues).length > 0) ||
      /may đo|custom/i.test(item.size)
  );
}

/** Tạo chuỗi mô tả phân loại ngắn gọn cho dòng giỏ hàng (không lặp "Size May đo · May đo") */
export function formatCartVariantSummary(
  item: Pick<CartItem, "color" | "size" | "measurements" | "measurementValues" | "bespoke">,
  labels: { size: string; custom: string }
): string {
  const isCustom = isCustomCartItem(item);
  const sizePart = isCustom ? labels.custom : `${labels.size} ${item.size}`;
  return [item.color, sizePart].filter(Boolean).join(" · ");
}

/** Ép số lượng về khoảng hợp lệ [1, MAX_LINE_QUANTITY] */
export function clampQuantity(quantity: number): number {
  return Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.floor(quantity) || 1));
}

/** % giảm của một dòng so với giá gốc (0 nếu không có giá gốc hợp lệ) */
export function getDiscountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

/**
 * Tính tổng tiền giỏ hàng (giá đã bao gồm VAT). Hàm thuần, dùng chung cho trang giỏ hàng, checkout và mini-cart.
 */
export function calculateCartTotals(items: CartItem[], discount: ActiveDiscount | null = null): CartTotals {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const savings = items.reduce(
    (sum, item) =>
      sum + (item.originalPrice && item.originalPrice > item.price ? (item.originalPrice - item.price) * item.quantity : 0),
    0
  );

  const discountAmount =
    discount?.type === "percentage" ? Math.round((subtotal * discount.value) / 100) : 0;

  const isFreeShipping = subtotal === 0 || discount?.type === "freeship";
  const shippingCost = isFreeShipping ? 0 : STANDARD_SHIPPING_FEE;

  return {
    subtotal,
    discountAmount,
    shippingCost,
    savings,
    total: Math.max(0, subtotal - discountAmount) + shippingCost,
    totalQuantity,
  };
}

/** Chuyển chuỗi giá VND đã định dạng (ví dụ "1.890.000 ₫") về số nguyên — chỉ dùng cho dữ liệu mock */
export function parseVndString(value: string): number {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

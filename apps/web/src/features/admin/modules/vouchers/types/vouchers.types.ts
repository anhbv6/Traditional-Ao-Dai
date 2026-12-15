import { type VoucherDiscountType } from "@repo/shared/promotions";

export type DiscountType = VoucherDiscountType;

/** Coupon đã chuẩn hóa để truyền qua Server Component (tiền là số nguyên VND, ngày dạng ISO) */
export interface AdminVoucher {
  id: string;
  code: string;
  description: string | null;
  descriptionEn: string | null;
  discountType: DiscountType;
  /** % giảm hoặc số tiền giảm cố định */
  value: number;
  minOrderValue: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  /** Số lượt tối đa mỗi khách hàng được dùng (null = không giới hạn) */
  perCustomerLimit: number | null;
  /** true = không áp dụng cho đơn có món may đo / thiết kế riêng */
  excludeCustom: boolean;
  startDate: string;
  endDate: string;
  isActive: boolean;
  /** Số đơn đã gắn mã — > 0 thì khóa đổi mã / xóa */
  ordersCount: number;
  createdAt: string;
}

export interface AdminVouchersData {
  vouchers: AdminVoucher[];
  now: string;
}

/** Dữ liệu form soạn coupon (ngày dạng YYYY-MM-DD theo giờ tiệm) */
export interface VoucherFormValues {
  code: string;
  description: string;
  descriptionEn: string;
  discountType: DiscountType;
  value: number;
  minOrderValue: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  excludeCustom: boolean;
  startDay: string;
  endDay: string;
  isActive: boolean;
}

export interface VoucherOrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  discountAmount: number;
  totalAmount: number;
  orderStatus: string;
  createdAt: string;
}

export interface VoucherEditorData {
  voucher: AdminVoucher | null;
  /** Tối đa 10 đơn mới nhất đã gắn mã (rỗng khi tạo mới) */
  recentOrders: VoucherOrderSummary[];
  /** Tổng tiền đã giảm trên các đơn hợp lệ (bỏ đơn hủy / hoàn) */
  totalDiscountGiven: number;
  now: string;
}

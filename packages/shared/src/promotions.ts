/**
 * Hợp đồng khuyến mãi dùng chung FE ↔ BE (coupon / voucher).
 * Chỉ code thuần — server luôn kiểm tra và tính lại số tiền giảm bằng đúng các hàm này khi tạo đơn.
 */

export const VOUCHER_DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED_AMOUNT'] as const
export type VoucherDiscountType = (typeof VOUCHER_DISCOUNT_TYPES)[number]

/** Mã coupon: chữ in hoa, số, gạch ngang (3–30 ký tự) — dễ đọc qua điện thoại, không nhầm dấu */
export const VOUCHER_CODE_REGEX = /^[A-Z0-9][A-Z0-9-]{2,29}$/

/** Chuẩn hóa mã khách gõ: bỏ khoảng trắng hai đầu, đổi thành chữ in hoa */
export function normalizeVoucherCode(raw: string): string {
  return raw.trim().toUpperCase()
}

export const VOUCHER_STATES = ['RUNNING', 'SCHEDULED', 'ENDED', 'DISABLED'] as const
export type VoucherState = (typeof VOUCHER_STATES)[number]

/** Lý do một coupon không còn dùng được — tách "hết hạn" và "hết lượt" để biết nên gia hạn hay nâng lượt */
export type VoucherEndReason = 'EXPIRED' | 'USED_UP' | null

export const VOUCHER_REJECT_REASONS = [
  'VOUCHER_DISABLED',
  'VOUCHER_NOT_STARTED',
  'VOUCHER_EXPIRED',
  'VOUCHER_USAGE_LIMIT_REACHED',
  'VOUCHER_CUSTOMER_LIMIT_REACHED',
  'VOUCHER_EXCLUDES_TAILORED',
  'VOUCHER_MIN_ORDER_NOT_MET',
  'VOUCHER_NO_DISCOUNT',
] as const
export type VoucherRejectReason = (typeof VOUCHER_REJECT_REASONS)[number]

export interface VoucherDiscountRule {
  discountType: VoucherDiscountType
  value: number
  minOrderValue: number | null
  maxDiscount: number | null
}

export interface VoucherLifecycleInput {
  isActive: boolean
  startDate: string
  endDate: string
  usageLimit: number | null
  usedCount: number
}

export interface VoucherRule extends VoucherDiscountRule, VoucherLifecycleInput {
  code: string
  perCustomerLimit: number | null
  excludeCustom: boolean
}

export interface VoucherOrderContext {
  /** Tổng tiền hàng trước giảm (VND) — voucher chỉ giảm trên tiền hàng, không giảm phí vận chuyển */
  subTotal: number
  /** Phí vận chuyển (VND) */
  shippingFee: number
  /** Đơn có ít nhất một món may đo / thiết kế riêng hay không */
  isTailored: boolean
  /** Số lần khách hàng hiện tại đã dùng mã này trước đó (mặc định 0) */
  customerUsedCount?: number
  /** Thời điểm kiểm tra dạng ISO (mặc định thời điểm hiện tại) */
  now?: string
}

export type VoucherEvaluation =
  | {
      applicable: true
      discountAmount: number
      /** true khi mức giảm theo % đã chạm trần maxDiscount */
      capped: boolean
      finalSubTotal: number
      shippingFee: number
      totalAmount: number
    }
  | {
      applicable: false
      reason: VoucherRejectReason
      /** Số tiền còn thiếu để đạt đơn tối thiểu (chỉ có khi reason = VOUCHER_MIN_ORDER_NOT_MET) */
      missingAmount?: number
      discountAmount: 0
      capped: false
      finalSubTotal: number
      shippingFee: number
      totalAmount: number
    }

/** Xác định lý do kết thúc của coupon (ưu tiên hết lượt trước hết hạn) */
export function endReason(voucher: Pick<VoucherLifecycleInput, 'endDate' | 'usageLimit' | 'usedCount'>, now: string): VoucherEndReason {
  if (voucher.usageLimit !== null && voucher.usedCount >= voucher.usageLimit) return 'USED_UP'
  if (voucher.endDate < now) return 'EXPIRED'
  return null
}

/** Suy trạng thái vòng đời coupon từ cờ bật/tắt, thời gian và lượt dùng */
export function voucherState(voucher: VoucherLifecycleInput, now: string): VoucherState {
  if (!voucher.isActive) return 'DISABLED'
  if (endReason(voucher, now)) return 'ENDED'
  if (voucher.startDate > now) return 'SCHEDULED'
  return 'RUNNING'
}

/**
 * Số tiền giảm cho một đơn (VND): chưa đạt đơn tối thiểu → 0; theo % thì làm tròn xuống tới nghìn đồng
 * và chặn bởi mức tối đa; không bao giờ vượt giá trị tiền hàng.
 */
export function computeVoucherDiscount(rule: VoucherDiscountRule, subTotal: number): number {
  if (subTotal <= 0 || (rule.minOrderValue !== null && subTotal < rule.minOrderValue)) return 0
  const raw = rule.discountType === 'PERCENTAGE' ? Math.floor((subTotal * rule.value) / 100 / 1000) * 1000 : rule.value
  const capped = rule.discountType === 'PERCENTAGE' && rule.maxDiscount !== null ? Math.min(raw, rule.maxDiscount) : raw
  return Math.max(0, Math.min(capped, subTotal))
}

/**
 * Kiểm tra đầy đủ điều kiện áp dụng coupon lên một đơn hàng và tính tổng tiền cuối cùng.
 * Dùng chung cho dialog giả lập ở admin, API preview giỏ hàng và bước tạo đơn `placeOrder`.
 */
export function evaluateVoucherForOrder(voucher: VoucherRule, context: VoucherOrderContext): VoucherEvaluation {
  const now = context.now ?? new Date().toISOString()
  const subTotal = Math.max(0, Math.round(context.subTotal))
  const shippingFee = Math.max(0, Math.round(context.shippingFee))
  const customerUsed = Math.max(0, context.customerUsedCount ?? 0)
  const reject = (reason: VoucherRejectReason, missingAmount?: number): VoucherEvaluation => ({
    applicable: false,
    reason,
    ...(missingAmount !== undefined ? { missingAmount } : {}),
    discountAmount: 0,
    capped: false,
    finalSubTotal: subTotal,
    shippingFee,
    totalAmount: subTotal + shippingFee,
  })

  if (!voucher.isActive) return reject('VOUCHER_DISABLED')
  if (voucher.usageLimit !== null && voucher.usedCount >= voucher.usageLimit) return reject('VOUCHER_USAGE_LIMIT_REACHED')
  if (voucher.startDate > now) return reject('VOUCHER_NOT_STARTED')
  if (voucher.endDate < now) return reject('VOUCHER_EXPIRED')
  if (voucher.perCustomerLimit !== null && customerUsed >= voucher.perCustomerLimit) {
    return reject('VOUCHER_CUSTOMER_LIMIT_REACHED')
  }
  if (voucher.excludeCustom && context.isTailored) return reject('VOUCHER_EXCLUDES_TAILORED')
  if (voucher.minOrderValue !== null && subTotal < voucher.minOrderValue) {
    return reject('VOUCHER_MIN_ORDER_NOT_MET', voucher.minOrderValue - subTotal)
  }

  const discountAmount = computeVoucherDiscount(voucher, subTotal)
  if (discountAmount <= 0) return reject('VOUCHER_NO_DISCOUNT')

  const rawPercent = voucher.discountType === 'PERCENTAGE' ? Math.floor((subTotal * voucher.value) / 100 / 1000) * 1000 : discountAmount
  const capped = voucher.discountType === 'PERCENTAGE' && voucher.maxDiscount !== null && rawPercent > voucher.maxDiscount
  const finalSubTotal = Math.max(0, subTotal - discountAmount)

  return {
    applicable: true,
    discountAmount,
    capped,
    finalSubTotal,
    shippingFee,
    totalAmount: finalSubTotal + shippingFee,
  }
}

// ─── Chương trình sale (Sale Event) ────────────────────────────────────────────

export const SALE_DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED_AMOUNT', 'FIXED_PRICE'] as const
export type SaleDiscountType = (typeof SALE_DISCOUNT_TYPES)[number]

export const SALE_SCOPES = ['ALL', 'COLLECTIONS', 'CATEGORIES', 'PRODUCTS'] as const
export type SaleScope = (typeof SALE_SCOPES)[number]

export const SALE_STORED_STATUSES = ['DRAFT', 'PUBLISHED', 'PAUSED'] as const
export type SaleStoredStatus = (typeof SALE_STORED_STATUSES)[number]

export const SALE_STATES = ['RUNNING', 'SCHEDULED', 'DRAFT', 'PAUSED', 'ENDED'] as const
export type SaleState = (typeof SALE_STATES)[number]

/** Giảm sâu hơn mức này thì nhắc kiểm tra (dễ gõ nhầm, bán dưới giá vốn vải + công may) */
export const DEEP_DISCOUNT_PERCENT = 50
/** Còn bấy nhiêu ngày thì coi là "sắp kết thúc" */
export const SALE_ENDING_SOON_DAYS = 3
/** Còn ≤ bấy nhiêu % suất thì coi là "sắp hết suất" */
export const SALE_QUOTA_LOW_RATIO = 0.2
/** Tối đa chương trình được ghim trang chủ cùng lúc (một dải banner) */
export const MAX_HOME_FEATURED_SALES = 1

export interface SaleLifecycleInput {
  status: SaleStoredStatus
  startAt: string
  endAt: string
  endedEarlyAt: string | null
}

/** Mốc kết thúc thật (kết thúc sớm thì lấy mốc đó) */
export function effectiveSaleEnd(event: Pick<SaleLifecycleInput, 'endAt' | 'endedEarlyAt'>): string {
  return event.endedEarlyAt ?? event.endAt
}

/** Trạng thái vòng đời tự suy từ trạng thái lưu + thời gian */
export function saleState(event: SaleLifecycleInput, now: string): SaleState {
  if (event.status === 'DRAFT') return 'DRAFT'
  if (event.endedEarlyAt || event.endAt <= now) return 'ENDED'
  if (event.status === 'PAUSED') return 'PAUSED'
  if (event.startAt > now) return 'SCHEDULED'
  return 'RUNNING'
}

/**
 * Giá sale của một món (VND).
 * - `%`: làm tròn LÊN tới nghìn đồng (khách thấy giá chẵn, tiệm không lỗ phần lẻ)
 * - `FIXED_AMOUNT`: trừ thẳng, không âm
 * - `FIXED_PRICE`: đồng giá, chỉ áp khi rẻ hơn giá gốc
 * - Giá đặt tay (`overridePrice`) luôn thắng nếu hợp lệ.
 */
export function computeSalePrice(
  basePrice: number,
  rule: { discountType: SaleDiscountType; value: number },
  overridePrice: number | null = null
): number {
  if (overridePrice !== null) return Math.max(0, Math.min(overridePrice, basePrice))
  if (rule.value <= 0) return basePrice
  switch (rule.discountType) {
    case 'PERCENTAGE':
      return Math.min(basePrice, Math.ceil((basePrice * (100 - Math.min(rule.value, 100))) / 100 / 1000) * 1000)
    case 'FIXED_AMOUNT':
      return Math.max(0, basePrice - rule.value)
    case 'FIXED_PRICE':
      return Math.min(basePrice, rule.value)
  }
}

export function discountPercent(basePrice: number, salePrice: number): number {
  return basePrice > 0 ? Math.round(((basePrice - salePrice) / basePrice) * 100) : 0
}

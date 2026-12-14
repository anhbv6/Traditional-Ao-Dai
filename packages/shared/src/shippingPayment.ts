/**
 * Hợp đồng dùng chung FE ↔ BE cho tính phí vận chuyển, quy tắc thanh toán và cấu hình ShippingPaymentPolicy.
 * Thuần TypeScript — không phụ thuộc React / Next / Express / Prisma.
 */

export const SHIPPING_PARTNER_CODES = ['GHN', 'GHTK', 'VIETTEL_POST'] as const
export type ShippingPartnerCode = (typeof SHIPPING_PARTNER_CODES)[number]

export type SharedPaymentMethod = 'COD' | 'BANK_TRANSFER' | 'DEPOSIT'
export type FreeReason = 'THRESHOLD' | 'TAILORED' | 'PICKUP' | null
export type DomesticDeliveryMode = 'PICKUP' | 'SHOP_DELIVERY' | 'PARTNER' | 'FALLBACK'
export type MethodBlock = 'DISABLED' | 'TAILORED_NO_COD' | 'COD_LIMIT' | 'PHONE_REQUIRED' | 'DEPOSIT_REQUIRED' | null

export const SHARED_DEPOSIT_PERCENT_MIN = 30
export const SHARED_DEPOSIT_PERCENT_MAX = 50
export const SHARED_SWIFT_REGEX = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/
export const SHARED_ACCOUNT_NUMBER_REGEX = /^[A-Z0-9]{3,25}$/

export interface SharedStorePickupConfig {
  enabled: boolean
  locationIds: string[]
  note: string
}

export interface SharedShopDeliveryBranchRule {
  locationId: string
  enabled: boolean
  provinceCode: string
  wardCodes: number[]
  fee: number
  extraItemFee: number
  etaMinDays: number
  etaMaxDays: number
  freeShipEligible: boolean
  note: string
}

export interface SharedShopDeliveryConfig {
  enabled: boolean
  branches: SharedShopDeliveryBranchRule[]
  provinceCode: string
  wardCodes: number[]
  fee: number
  extraItemFee: number
  etaMinDays: number
  etaMaxDays: number
  freeShipEligible: boolean
  note: string
}

export interface SharedShippingPartnerConfig {
  code: ShippingPartnerCode
  enabled: boolean
  shopName: string
  shopId: string
  tokenMasked: string
  hasToken: boolean
  sandbox: boolean
  note: string
}

export interface SharedFallbackShippingConfig {
  defaultWeightGrams: number
  baseFee: number
  extraItemFee: number
  etaMinDays: number
  etaMaxDays: number
  freeShipEligible: boolean
}

export interface SharedFreeShippingRule {
  enabled: boolean
  threshold: number
  tailoredAlwaysFree: boolean
}

export interface SharedDeliveryPauseRule {
  from: string
  to: string
  message: string
}

export interface SharedPaymentMethodConfig {
  method: SharedPaymentMethod
  enabled: boolean
  customerNote: string
}

export interface SharedCodRule {
  maxOrderValue: number | null
  verifiedPhoneOnly: boolean
}

export interface SharedDepositRule {
  percent: number
  requiredAbove: number | null
}

export interface SharedBankAccount {
  bankBin: string
  bankName: string
  accountNumber: string
  accountName: string
  branch: string
  international: {
    swift: { enabled: boolean; swiftCode: string; note: string }
    paypal: { enabled: boolean; account: string; note: string }
    cardGateway: { enabled: false }
  }
}

export interface SharedPaymentDeadline {
  remindAfterHours: number
  autoCancelAfterHours: number | null
}

export interface SharedInternationalShippingZone {
  id: string
  name: string
  countryCodes: string[]
  baseFee: number
  extraItemFee: number
  etaMinDays: number
  etaMaxDays: number
  carrierName: string
  freeShipEligible: boolean
}

export interface SharedShippingPaymentPolicy {
  pickup: SharedStorePickupConfig
  shopDelivery: SharedShopDeliveryConfig
  partners: SharedShippingPartnerConfig[]
  fallbackShipping: SharedFallbackShippingConfig
  internationalShippingEnabled: boolean
  internationalZones: SharedInternationalShippingZone[]
  domesticPaymentEnabled: boolean
  internationalPaymentEnabled: boolean
  freeShipping: SharedFreeShippingRule
  deliveryPause: SharedDeliveryPauseRule | null
  methods: SharedPaymentMethodConfig[]
  cod: SharedCodRule
  deposit: SharedDepositRule
  bank: SharedBankAccount
  deadline: SharedPaymentDeadline
}

export interface SharedShippingQuote {
  mode: DomesticDeliveryMode
  partner: SharedShippingPartnerConfig | null
  weightGrams: number
  rawFee: number
  fee: number
  freeReason: FreeReason
  missingForFree: number | null
  etaMinDays: number
  etaMaxDays: number
}

export interface SharedInternationalShippingQuote {
  zone: SharedInternationalShippingZone | null
  rawFee: number
  fee: number
  freeReason: FreeReason
  missingForFree: number | null
  etaMinDays: number
  etaMaxDays: number
}

export interface SharedPaymentOption {
  method: SharedPaymentMethod
  block: MethodBlock
  prepay: number
  onDelivery: number
}

/** Kiểm tra một đối tác bên thứ 3 đã nhập đủ thông tin kết nối cơ bản chưa */
export function isShippingPartnerConfigured(partner: Pick<SharedShippingPartnerConfig, 'code' | 'hasToken' | 'shopId'>): boolean {
  if (!partner.hasToken) return false
  if (partner.code === 'GHN' && !partner.shopId.trim()) return false
  return true
}

/** Kiểm tra ngày YYYY-MM-DD có rơi vào khoảng tạm ngưng giao hàng hay không */
export function isDeliveryPausedOn(pause: SharedDeliveryPauseRule | null, isoDay: string): boolean {
  if (!pause || !pause.from || !pause.to) return false
  return isoDay >= pause.from && isoDay <= pause.to
}

/** Tính tiền phải chuyển trước (cọc làm tròn lên nghìn đồng cho dễ chuyển khoản) */
export function computePolicyPrepayAmount(total: number, method: SharedPaymentMethod, depositPercent = 30): number {
  if (method === 'COD') return 0
  if (method === 'BANK_TRANSFER') return Math.max(0, Math.round(total))
  const clamped = Math.min(SHARED_DEPOSIT_PERCENT_MAX, Math.max(SHARED_DEPOSIT_PERCENT_MIN, depositPercent))
  return Math.ceil((Math.max(0, total) * clamped) / 100 / 1000) * 1000
}

/** Tính phí giao nội địa theo mô hình 3 lớp (Nhận tại tiệm → Tiệm tự giao theo cơ sở → Đối tác / Dự phòng) */
export function quoteDomesticShipping(
  policy: Pick<SharedShippingPaymentPolicy, 'pickup' | 'shopDelivery' | 'partners' | 'fallbackShipping' | 'freeShipping'>,
  input: {
    provinceCode: string
    wardCode?: number | null
    subtotal: number
    items: number
    hasTailored: boolean
    pickup: boolean
    /** Nếu API đối tác đã trả về cước thực tế, truyền vào để áp cùng luật miễn phí */
    livePartnerFee?: number | null
    livePartnerEtaDays?: { min: number; max: number } | null
  }
): SharedShippingQuote {
  const weightGrams = Math.max(1, input.items) * policy.fallbackShipping.defaultWeightGrams

  if (input.pickup && policy.pickup.enabled) {
    return {
      mode: 'PICKUP',
      partner: null,
      weightGrams,
      rawFee: 0,
      fee: 0,
      freeReason: 'PICKUP',
      missingForFree: null,
      etaMinDays: 0,
      etaMaxDays: 0,
    }
  }

  const { shopDelivery, freeShipping, fallbackShipping } = policy
  const activeBranches =
    shopDelivery.branches.length > 0
      ? shopDelivery.branches.filter((branch) => branch.enabled && Boolean(branch.provinceCode))
      : shopDelivery.provinceCode
        ? [
            {
              locationId: 'default',
              enabled: true,
              provinceCode: shopDelivery.provinceCode,
              wardCodes: shopDelivery.wardCodes,
              fee: shopDelivery.fee,
              extraItemFee: shopDelivery.extraItemFee,
              etaMinDays: shopDelivery.etaMinDays,
              etaMaxDays: shopDelivery.etaMaxDays,
              freeShipEligible: shopDelivery.freeShipEligible,
              note: shopDelivery.note,
            },
          ]
        : []

  const matchedBranch = shopDelivery.enabled
    ? activeBranches.find(
        (branch) =>
          branch.provinceCode === input.provinceCode &&
          (branch.wardCodes.length === 0 ||
            (input.wardCode !== undefined && input.wardCode !== null && branch.wardCodes.includes(input.wardCode)))
      ) ?? null
    : null

  if (matchedBranch) {
    const rawFee = matchedBranch.fee + Math.max(0, input.items - 1) * matchedBranch.extraItemFee
    let freeReason: FreeReason = null
    if (freeShipping.enabled && freeShipping.tailoredAlwaysFree && input.hasTailored) freeReason = 'TAILORED'
    else if (freeShipping.enabled && matchedBranch.freeShipEligible && input.subtotal >= freeShipping.threshold) freeReason = 'THRESHOLD'
    const missingForFree =
      !freeReason && freeShipping.enabled && matchedBranch.freeShipEligible && rawFee > 0
        ? Math.max(0, freeShipping.threshold - input.subtotal)
        : null
    return {
      mode: 'SHOP_DELIVERY',
      partner: null,
      weightGrams,
      rawFee,
      fee: freeReason ? 0 : rawFee,
      freeReason,
      missingForFree,
      etaMinDays: matchedBranch.etaMinDays,
      etaMaxDays: matchedBranch.etaMaxDays,
    }
  }

  const activePartner = policy.partners.find((partner) => partner.enabled && isShippingPartnerConfigured(partner)) ?? null
  const useLiveFee = activePartner !== null && typeof input.livePartnerFee === 'number' && input.livePartnerFee >= 0
  const rawFee = useLiveFee
    ? Math.round(input.livePartnerFee!)
    : fallbackShipping.baseFee + Math.max(0, input.items - 1) * fallbackShipping.extraItemFee
  let freeReason: FreeReason = null
  if (freeShipping.enabled && freeShipping.tailoredAlwaysFree && input.hasTailored) freeReason = 'TAILORED'
  else if (freeShipping.enabled && fallbackShipping.freeShipEligible && input.subtotal >= freeShipping.threshold) freeReason = 'THRESHOLD'
  const missingForFree =
    !freeReason && freeShipping.enabled && fallbackShipping.freeShipEligible && rawFee > 0
      ? Math.max(0, freeShipping.threshold - input.subtotal)
      : null

  return {
    mode: activePartner ? 'PARTNER' : 'FALLBACK',
    partner: activePartner,
    weightGrams,
    rawFee,
    fee: freeReason ? 0 : rawFee,
    freeReason,
    missingForFree,
    etaMinDays: useLiveFee && input.livePartnerEtaDays ? input.livePartnerEtaDays.min : fallbackShipping.etaMinDays,
    etaMaxDays: useLiveFee && input.livePartnerEtaDays ? input.livePartnerEtaDays.max : fallbackShipping.etaMaxDays,
  }
}

/** Tính phí giao quốc tế theo mã quốc gia ISO-2 */
export function quoteIntlShipping(
  policy: Pick<SharedShippingPaymentPolicy, 'internationalShippingEnabled' | 'internationalZones' | 'freeShipping'>,
  input: { countryCode: string; subtotal: number; items: number; hasTailored: boolean }
): SharedInternationalShippingQuote {
  if (!policy.internationalShippingEnabled) {
    return { zone: null, rawFee: 0, fee: 0, freeReason: null, missingForFree: null, etaMinDays: 0, etaMaxDays: 0 }
  }
  const iso = input.countryCode.trim().toUpperCase()
  const zone = policy.internationalZones.find((item) => item.countryCodes.includes(iso)) ?? null
  if (!zone) {
    return { zone: null, rawFee: 0, fee: 0, freeReason: null, missingForFree: null, etaMinDays: 0, etaMaxDays: 0 }
  }
  const rawFee = zone.baseFee + Math.max(0, input.items - 1) * zone.extraItemFee
  const { freeShipping } = policy
  let freeReason: FreeReason = null
  if (freeShipping.enabled && zone.freeShipEligible && freeShipping.tailoredAlwaysFree && input.hasTailored) {
    freeReason = 'TAILORED'
  } else if (freeShipping.enabled && zone.freeShipEligible && input.subtotal >= freeShipping.threshold) {
    freeReason = 'THRESHOLD'
  }
  const missingForFree =
    !freeReason && freeShipping.enabled && zone.freeShipEligible && rawFee > 0
      ? Math.max(0, freeShipping.threshold - input.subtotal)
      : null
  return {
    zone,
    rawFee,
    fee: freeReason ? 0 : rawFee,
    freeReason,
    missingForFree,
    etaMinDays: zone.etaMinDays,
    etaMaxDays: zone.etaMaxDays,
  }
}

/** Xác định phương thức thanh toán hợp lệ cho một đơn hàng + số tiền phải chuyển trước / thu khi nhận */
export function resolvePaymentOptions(
  policy: Pick<SharedShippingPaymentPolicy, 'methods' | 'cod' | 'deposit'>,
  input: { total: number; hasTailored: boolean; verifiedPhone: boolean }
): SharedPaymentOption[] {
  return policy.methods.map(({ method, enabled }) => {
    let block: MethodBlock = null
    if (!enabled) block = 'DISABLED'
    else if (input.hasTailored && method === 'COD') block = 'TAILORED_NO_COD'
    else if (method === 'COD' && policy.cod.verifiedPhoneOnly && !input.verifiedPhone) block = 'PHONE_REQUIRED'
    else if (method === 'COD' && policy.cod.maxOrderValue !== null && input.total > policy.cod.maxOrderValue) {
      block = 'COD_LIMIT'
    } else if (
      method === 'COD' &&
      policy.deposit.requiredAbove !== null &&
      input.total >= policy.deposit.requiredAbove
    ) {
      block = 'DEPOSIT_REQUIRED'
    }
    const prepay = computePolicyPrepayAmount(input.total, method, policy.deposit.percent)
    return { method, block, prepay, onDelivery: Math.max(0, input.total - prepay) }
  })
}

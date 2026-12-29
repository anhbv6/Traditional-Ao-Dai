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

export interface CheckoutPickupLocation {
  id: string
  nameVi: string
  nameEn: string
  addressVi: string
  addressEn: string
}

export interface PublicBankTransferInfo {
  bankBin: string
  bankName: string
  accountNumber: string
  accountName: string
  qrUrl: string
}

export interface PublicShippingPayment {
  pickup: { enabled: boolean; locations: CheckoutPickupLocation[]; note: string }
  delivery: {
    paused: boolean
    pause: SharedDeliveryPauseRule | null
    freeShipping: SharedFreeShippingRule
    standard: Pick<SharedFallbackShippingConfig, 'baseFee' | 'extraItemFee' | 'etaMinDays' | 'etaMaxDays'>
    local: { enabled: boolean; areas: Pick<SharedShopDeliveryBranchRule, 'provinceCode' | 'wardCodes' | 'fee' | 'extraItemFee' | 'etaMinDays' | 'etaMaxDays' | 'freeShipEligible'>[] }
    internationalEnabled: boolean
    internationalZones: SharedInternationalShippingZone[]
  }
  payment: {
    methods: SharedPaymentMethodConfig[]
    cod: SharedCodRule
    deposit: SharedDepositRule
    bank: PublicBankTransferInfo | null
    international: { swiftEnabled: boolean; paypalEnabled: boolean }
  }
}

export interface CheckoutWard { code: number; name: string }

export interface OrderQuoteDto {
  subtotal: number
  discountAmount: number
  shippingFee: number
  total: number
  hasTailored: boolean
  delivery: { mode: Exclude<DomesticDeliveryMode, 'PARTNER'>; etaMinDays: number | null; etaMaxDays: number | null }
  paymentOptions: { method: SharedPaymentMethod; customerNote: string }[]
  depositPercent: number
}

const shippingDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' })

/** Chỉ áp dụng vùng tiệm tự giao khi cơ sở gốc còn mở và cùng tỉnh đã cấu hình. */
export function resolveShopDelivery(
  delivery: SharedShopDeliveryConfig,
  locations: readonly { id: string; isActive: boolean; provinceCode: string }[],
): SharedShopDeliveryConfig {
  if (!delivery.branches.length) return delivery
  const branches = delivery.branches.filter((branch) => branch.enabled && locations.some((location) =>
    location.isActive && location.id === branch.locationId && (!location.provinceCode || location.provinceCode === branch.provinceCode),
  ))
  return { ...delivery, enabled: delivery.enabled && branches.length > 0, branches }
}

/** Áp lịch ngừng giao theo ngày của tiệm, kể cả khi server chạy theo múi giờ khác. */
export function isStoreDeliveryPaused(pause: SharedDeliveryPauseRule | null, now = new Date()): boolean {
  return isDeliveryPausedOn(pause, shippingDateFormatter.format(now))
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

/** 34 tỉnh / thành theo địa giới mới từ 07/2025 (kèm mã chuẩn Tổng cục Thống kê khớp provinces.open-api.vn v2) */
export const VIETNAM_PROVINCES = (
  [
    ['HN', 1, 'Hà Nội', 'Thành phố Hà Nội', 'NORTH'],
    ['HP', 31, 'Hải Phòng', 'Thành phố Hải Phòng', 'NORTH'],
    ['QNI', 22, 'Quảng Ninh', 'Tỉnh Quảng Ninh', 'NORTH'],
    ['BN', 24, 'Bắc Ninh', 'Tỉnh Bắc Ninh', 'NORTH'],
    ['HY', 33, 'Hưng Yên', 'Tỉnh Hưng Yên', 'NORTH'],
    ['NB', 37, 'Ninh Bình', 'Tỉnh Ninh Bình', 'NORTH'],
    ['PT', 25, 'Phú Thọ', 'Tỉnh Phú Thọ', 'NORTH'],
    ['TN', 19, 'Thái Nguyên', 'Tỉnh Thái Nguyên', 'NORTH'],
    ['TQ', 8, 'Tuyên Quang', 'Tỉnh Tuyên Quang', 'NORTH'],
    ['LS', 20, 'Lạng Sơn', 'Tỉnh Lạng Sơn', 'NORTH'],
    ['CB', 4, 'Cao Bằng', 'Tỉnh Cao Bằng', 'NORTH'],
    ['LC', 15, 'Lào Cai', 'Tỉnh Lào Cai', 'NORTH'],
    ['SL', 14, 'Sơn La', 'Tỉnh Sơn La', 'NORTH'],
    ['DB', 11, 'Điện Biên', 'Tỉnh Điện Biên', 'NORTH'],
    ['LCH', 12, 'Lai Châu', 'Tỉnh Lai Châu', 'NORTH'],
    ['TH', 38, 'Thanh Hóa', 'Tỉnh Thanh Hóa', 'CENTRAL'],
    ['NA', 40, 'Nghệ An', 'Tỉnh Nghệ An', 'CENTRAL'],
    ['HT', 42, 'Hà Tĩnh', 'Tỉnh Hà Tĩnh', 'CENTRAL'],
    ['QT', 44, 'Quảng Trị', 'Tỉnh Quảng Trị', 'CENTRAL'],
    ['HUE', 46, 'Huế', 'Thành phố Huế', 'CENTRAL'],
    ['DN', 48, 'Đà Nẵng', 'Thành phố Đà Nẵng', 'CENTRAL'],
    ['QNG', 51, 'Quảng Ngãi', 'Tỉnh Quảng Ngãi', 'CENTRAL'],
    ['GL', 52, 'Gia Lai', 'Tỉnh Gia Lai', 'CENTRAL'],
    ['KH', 56, 'Khánh Hòa', 'Tỉnh Khánh Hòa', 'CENTRAL'],
    ['DL', 66, 'Đắk Lắk', 'Tỉnh Đắk Lắk', 'CENTRAL'],
    ['LD', 68, 'Lâm Đồng', 'Tỉnh Lâm Đồng', 'CENTRAL'],
    ['HCM', 79, 'TP. Hồ Chí Minh', 'Thành phố Hồ Chí Minh', 'SOUTH'],
    ['DNA', 75, 'Đồng Nai', 'Tỉnh Đồng Nai', 'SOUTH'],
    ['TNI', 80, 'Tây Ninh', 'Tỉnh Tây Ninh', 'SOUTH'],
    ['CT', 92, 'Cần Thơ', 'Thành phố Cần Thơ', 'SOUTH'],
    ['VL', 86, 'Vĩnh Long', 'Tỉnh Vĩnh Long', 'SOUTH'],
    ['DT', 82, 'Đồng Tháp', 'Tỉnh Đồng Tháp', 'SOUTH'],
    ['CM', 96, 'Cà Mau', 'Tỉnh Cà Mau', 'SOUTH'],
    ['AG', 91, 'An Giang', 'Tỉnh An Giang', 'SOUTH'],
  ] as const
).map(([code, apiCode, name, fullName, region]) => ({ code, apiCode, name, fullName, region }))

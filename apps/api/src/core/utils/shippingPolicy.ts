import { prisma } from '@repo/db'
import { DEPOSIT_PERCENT_DEFAULT, PAYMENT_METHODS, STANDARD_SHIPPING_FEE } from '@repo/shared/orders'
import {
  VIETNAM_PROVINCES,
  isStoreDeliveryPaused,
  resolveShopDelivery,
  type CheckoutWard,
  type PublicBankTransferInfo,
  type PublicShippingPayment,
  type SharedBankAccount,
  type SharedShippingPaymentPolicy,
} from '@repo/shared/shipping-payment'
import {
  formatLocationAddress,
  normalizeStorefrontSettings,
  type StoreLocation,
} from '@repo/shared/storefront-settings'
import { AppError } from '../http/AppError'

export async function loadShippingPolicy() {
  const row = await prisma.shippingPaymentPolicy.findUnique({
    where: { id: 1 },
    select: { settings: true, version: true },
  })
  if (!row?.settings || typeof row.settings !== 'object' || Array.isArray(row.settings))
    return { policy: null, version: 0 }
  const saved = row.settings as unknown as SharedShippingPaymentPolicy
  if (!saved.fallbackShipping || !saved.freeShipping || !saved.cod || !saved.deposit || !Array.isArray(saved.methods)) {
    console.warn('[Shipping] Cấu hình đã lưu thiếu phần tính cước hoặc thanh toán')
    return { policy: null, version: row.version }
  }
  const policy = {
    ...saved,
    pickup: {
      enabled: saved.pickup?.enabled === true,
      note: saved.pickup?.note ?? '',
      locationIds: saved.pickup?.locationIds ?? [],
    },
    shopDelivery: saved.shopDelivery
      ? {
          ...saved.shopDelivery,
          branches: saved.shopDelivery.branches ?? [],
          wardCodes: saved.shopDelivery.wardCodes ?? [],
        }
      : {
          enabled: false,
          branches: [],
          provinceCode: '',
          wardCodes: [],
          fee: 0,
          extraItemFee: 0,
          etaMinDays: 0,
          etaMaxDays: 0,
          freeShipEligible: false,
          note: '',
        },
    partners: Array.isArray(saved.partners) ? saved.partners : [],
    deliveryPause: saved.deliveryPause ?? null,
  }
  return { policy, version: row.version }
}

export async function loadStoreLocations() {
  const row = await prisma.storefrontSettings.findUnique({ where: { id: 1 }, select: { settings: true } })
  return normalizeStorefrontSettings(row?.settings).brand.locations
}

/** Giữ cùng tập cơ sở có thể chọn khi trả API và khi xác nhận địa điểm nhận. */
export function pickupLocations(
  policy: SharedShippingPaymentPolicy | null,
  locations: StoreLocation[]
): StoreLocation[] {
  if (!policy?.pickup.enabled) return []
  const allowedIds = policy.pickup.locationIds
  return locations.filter(
    (location) =>
      location.isActive &&
      Boolean(formatLocationAddress(location)) &&
      (allowedIds.length === 0 || allowedIds.includes(location.id))
  )
}

/** Tạo thông tin chuyển khoản công khai (VietQR qr_only) cho chân trang & hướng dẫn thanh toán */
function buildPublicBankInfo(
  policy: SharedShippingPaymentPolicy | null,
  bank?: Partial<SharedBankAccount> | null
): PublicBankTransferInfo | null {
  if (policy?.domesticPaymentEnabled === false) return null
  const bankBin = bank?.bankBin?.trim() ?? ''
  const bankName = bank?.bankName?.trim() ?? ''
  const accountNumber = bank?.accountNumber?.trim() ?? ''
  const accountName = bank?.accountName?.trim() ?? ''
  if (!bankName || !accountNumber) return null

  const params = new URLSearchParams()
  if (accountName) params.set('accountName', accountName)
  const qs = params.toString()
  const qrUrl = bankBin
    ? `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(accountNumber)}-qr_only.png${qs ? `?${qs}` : ''}`
    : ''

  return { bankBin, bankName, accountNumber, accountName, qrUrl }
}

/** Ánh xạ từng trường công khai. Kết nối đối tác và thông tin nội bộ ở lại server. */
export function publicShippingPayment(
  policy: SharedShippingPaymentPolicy | null,
  locations: StoreLocation[]
): PublicShippingPayment {
  const eligible = pickupLocations(policy, locations)
  const fallback = policy?.fallbackShipping
  const pause = policy?.deliveryPause
  const free = policy?.freeShipping
  const local = policy ? resolveShopDelivery(policy.shopDelivery, locations) : null
  const localAreas = local?.enabled ? (local.branches.length ? local.branches : local.provinceCode ? [local] : []) : []
  const methods = policy?.methods ?? PAYMENT_METHODS.map((method) => ({ method, enabled: true, customerNote: '' }))
  return {
    pickup: {
      enabled: eligible.length > 0,
      note: policy?.pickup.note ?? '',
      locations: eligible.map((location) => ({
        id: location.id,
        nameVi: location.nameVi,
        nameEn: location.nameEn,
        addressVi: formatLocationAddress(location, 'vi'),
        addressEn: formatLocationAddress(location, 'en'),
      })),
    },
    delivery: {
      paused: isStoreDeliveryPaused(pause ?? null),
      pause: pause ? { from: pause.from, to: pause.to, message: pause.message } : null,
      freeShipping: {
        enabled: free?.enabled ?? false,
        threshold: free?.threshold ?? 0,
        tailoredAlwaysFree: free?.tailoredAlwaysFree ?? false,
      },
      standard: {
        baseFee: fallback?.baseFee ?? STANDARD_SHIPPING_FEE,
        extraItemFee: fallback?.extraItemFee ?? 0,
        etaMinDays: fallback?.etaMinDays ?? 0,
        etaMaxDays: fallback?.etaMaxDays ?? 0,
      },
      local: {
        enabled: localAreas.length > 0,
        areas: localAreas.map(
          ({ provinceCode, wardCodes, fee, extraItemFee, etaMinDays, etaMaxDays, freeShipEligible }) => ({
            provinceCode,
            wardCodes,
            fee,
            extraItemFee,
            etaMinDays,
            etaMaxDays,
            freeShipEligible,
          })
        ),
      },
      internationalEnabled: policy?.internationalShippingEnabled ?? false,
      internationalZones: (policy?.internationalShippingEnabled ? (policy.internationalZones ?? []) : []).map(
        (zone) => ({
          id: zone.id,
          name: zone.name,
          countryCodes: zone.countryCodes,
          baseFee: zone.baseFee,
          extraItemFee: zone.extraItemFee,
          etaMinDays: zone.etaMinDays,
          etaMaxDays: zone.etaMaxDays,
          carrierName: zone.carrierName,
          freeShipEligible: zone.freeShipEligible,
        })
      ),
    },
    payment: {
      methods: methods.map(({ method, enabled, customerNote }) => ({ method, enabled, customerNote })),
      cod: {
        maxOrderValue: policy?.cod.maxOrderValue ?? null,
        verifiedPhoneOnly: policy?.cod.verifiedPhoneOnly ?? false,
      },
      deposit: {
        percent: policy?.deposit.percent ?? DEPOSIT_PERCENT_DEFAULT,
        requiredAbove: policy?.deposit.requiredAbove ?? null,
      },
      bank: buildPublicBankInfo(policy, policy?.bank),
      international: {
        swiftEnabled: Boolean(policy?.bank?.international?.swift?.enabled),
        paypalEnabled: Boolean(policy?.bank?.international?.paypal?.enabled),
      },
    },
  }
}

const wardCache = new Map<string, { until: number; wards: CheckoutWard[] }>()

/** Lấy danh mục phường/xã theo mã tỉnh đã biết và lưu trong bộ nhớ. */
export async function loadShippingWards(provinceCode: string): Promise<CheckoutWard[]> {
  const province = VIETNAM_PROVINCES.find((item) => item.code === provinceCode)
  if (!province) throw new AppError(400, 'ORDER_SHIPPING_AREA_INVALID')
  const previous = wardCache.get(provinceCode)
  if (previous && previous.until > Date.now()) return previous.wards

  try {
    const response = await fetch(`https://provinces.open-api.vn/api/v2/p/${province.apiCode}?depth=2`, {
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = (await response.json()) as { wards?: { code?: unknown; name?: unknown }[] }
    const wards = (Array.isArray(data.wards) ? data.wards : []).flatMap(({ code, name }) =>
      typeof code === 'number' && Number.isInteger(code) && code > 0 && typeof name === 'string' && name.trim()
        ? [{ code, name: name.trim() }]
        : []
    )
    if (wards.length === 0) throw new Error('No wards returned')
    wardCache.set(provinceCode, { until: Date.now() + 86400000, wards })
    return wards
  } catch (error) {
    if (previous) return previous.wards
    console.warn('[Shipping] Không tải được phường/xã:', error instanceof Error ? error.message : error)
    throw new AppError(503, 'ORDER_SHIPPING_WARDS_UNAVAILABLE')
  }
}

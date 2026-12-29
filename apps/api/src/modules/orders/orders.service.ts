import { randomBytes, randomInt } from 'crypto'
import { prisma, Prisma } from '@repo/db'
import { normalizeEmail, normalizeVietnamPhone, toVnd } from '@repo/shared'
import { productMaterialIds } from '@repo/shared/materials'
import { isMeasurementKey, quoteBigsize, validateMeasurements, type MeasurementInput, type SizeChartColumnData } from '@repo/shared/sizing'
import { productMaterialsUsable, readUsableProductMaterials } from '../../core/utils/materialAvailability'
import {
  BESPOKE_PRODUCT_SLUG,
  quoteBespoke,
  type BespokeConfig,
} from '@repo/shared/bespoke'
import {
  ORDER_CODE_ALPHABET,
  ORDER_CODE_SUFFIX_LENGTH,
  DEPOSIT_PERCENT_DEFAULT,
  ORDER_MEASUREMENT_KEYS,
  PAYMENT_METHODS,
  STANDARD_SHIPPING_FEE,
  TRACKING_STEPS,
  UNPAID_RESERVATION_TIMEOUT_MS,
  buildTransferContent,
  computePrepayAmount,
  isPaymentMethodAllowed,
  resolveCustomerOrderStage,
  resolveTrackingProgress,
  tailoringStepIndex,
  type CustomerOrderSummaryDto,
  type OrderAmountsDto,
  type OrderLookupDto,
  type OrderMeasurements,
  type OrderTimelineDto,
  type PaymentInstructionDto,
  type PaymentMethod,
  type PlaceOrderResultDto,
  type ShippingDetail,
} from '@repo/shared/orders'
import {
  evaluateVoucherForOrder,
  normalizeVoucherCode,
} from '@repo/shared/promotions'
import {
  VIETNAM_PROVINCES,
  isStoreDeliveryPaused,
  quoteDomesticShipping,
  resolvePaymentOptions,
  resolveShopDelivery,
  type OrderQuoteDto,
  type SharedBankAccount,
  type SharedShippingPaymentPolicy,
} from '@repo/shared/shipping-payment'
import { type StoreLocation } from '@repo/shared/storefront-settings'
import { loadShippingPolicy, loadShippingWards, loadStoreLocations, pickupLocations } from '../../core/utils/shippingPolicy'
import { PUBLIC_PRODUCT_WHERE, readActiveSales, resolveCatalogPrice } from '../../core/utils/catalogPricing'
import { env } from '../../config/env'
import { redis } from '../../infra/redis'
import { mailProvider } from '../../infra/mailer'
import { smsProvider } from '../../infra/sms'
import { AppError } from '../../core/http/AppError'
import { hashToken } from '../../core/security/session'
import { createOrderAccessToken, resolveOrderAccessToken } from '../../core/security/orderAccess'
import { deliverOtp, verifyOtp, type SendOtpResult } from '../otp/otp.service'
import {
  sizePricingSnapshotSchema,
  type CreateAfterSalesTicketInput,
  type ListMyOrdersQuery,
  type LookupOrderInput,
  type OrderLineInput,
  type OrderMeasurementsInput,
  type PlaceOrderInput,
  type QuoteOrderInput,
  type ShippingInput,
  type UpdateOrderAddressInput,
  type UpdateOrderMeasurementsInput,
} from './orders.schema'

/** Transaction đặt hàng (trừ kho + đơn + dòng + token) — nới hạn mặc định 5 giây cho DB từ xa */
const PLACE_ORDER_TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 }

/** Phiên sửa đơn sau khi nhập đúng OTP */
const EDIT_GRANT_TTL_SECONDS = 15 * 60

/** Trạng thái đơn còn sửa được địa chỉ (chưa giao cho đơn vị vận chuyển) */
const ADDRESS_EDITABLE_STATUSES = ['PENDING', 'CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP'] as const
/** Số đo chỉ sửa được khi xưởng chưa cắt vải */
const MEASUREMENT_EDITABLE_ORDER_STATUSES = ['PENDING', 'CONFIRMED'] as const
const MEASUREMENT_EDITABLE_TAILORING = ['WAITING_FABRIC', 'NOT_APPLICABLE'] as const

// ─── Tiện ích ──────────────────────────────────────────────────────────────────

/** TC-YYMM-XXXX: đuôi lấy ngẫu nhiên bằng CSPRNG → không suy ra được mã đơn khác */
function generateOrderCode(now = new Date()): string {
  const yymm = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`
  let suffix = ''
  for (let i = 0; i < ORDER_CODE_SUFFIX_LENGTH; i++) {
    suffix += ORDER_CODE_ALPHABET[randomInt(0, ORDER_CODE_ALPHABET.length)]
  }
  return `TC-${yymm}-${suffix}`
}

const RETURN_TICKET_CODE_LENGTH = 6

/** RQ-XXXXXX: mã phiếu hậu mãi sinh bằng CSPRNG */
function generateReturnTicketCode(): string {
  let suffix = ''
  for (let i = 0; i < RETURN_TICKET_CODE_LENGTH; i++) {
    suffix += ORDER_CODE_ALPHABET[randomInt(0, ORDER_CODE_ALPHABET.length)]
  }
  return `RQ-${suffix}`
}

/** Đối chiếu SĐT hoặc email khách nhập với thông tin gốc của đơn hàng */
function matchesOrderContact(order: { customerEmail: string; customerPhone: string }, rawContact: string): boolean {
  const contact = rawContact.trim()
  if (contact.includes('@')) {
    return normalizeEmail(contact) === normalizeEmail(order.customerEmail)
  }
  const normalizedInput = normalizeVietnamPhone(contact.replace(/\s+/g, '')) ?? ''
  const normalizedOrder = normalizeVietnamPhone(order.customerPhone) ?? order.customerPhone
  return normalizedInput !== '' && normalizedInput === normalizedOrder
}

function maskPhone(phone: string): string {
  if (phone.length < 6) return '•'.repeat(phone.length)
  return `${phone.slice(0, 2)}${'•'.repeat(phone.length - 5)}${phone.slice(-3)}`
}

function formatAddress(detail: ShippingDetail): string {
  return [detail.addressLine, detail.ward, detail.district, detail.province].filter(Boolean).join(', ')
}

function readShippingDetail(value: Prisma.JsonValue | null): ShippingDetail | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const { province, district, ward, addressLine, pickupLocationId, provinceCode, wardCode } = value as Record<string, unknown>
  if ([province, district, ward, addressLine].every((part) => typeof part === 'string')) {
    return {
      province, district, ward, addressLine,
      ...(typeof pickupLocationId === 'string' ? { pickupLocationId } : {}),
      ...(typeof provinceCode === 'string' ? { provinceCode } : {}),
      ...(typeof wardCode === 'number' ? { wardCode } : {}),
    } as ShippingDetail
  }
  return null
}

function pickMeasurements(source: Partial<Record<(typeof ORDER_MEASUREMENT_KEYS)[number], number | null>>): OrderMeasurements {
  const result: OrderMeasurements = {}
  for (const key of ORDER_MEASUREMENT_KEYS) {
    const value = source[key]
    if (typeof value === 'number') result[key] = value
  }
  return result
}

/** Cột số đo của OrderItem (null cho số đo không nhập) */
function measurementColumns(input: OrderMeasurementsInput | undefined) {
  return Object.fromEntries(ORDER_MEASUREMENT_KEYS.map((key) => [key, input?.[key] ?? null])) as Record<
    (typeof ORDER_MEASUREMENT_KEYS)[number],
    number | null
  >
}

function buildPaymentInstruction(
  orderCode: string,
  amount: number,
  bank?: Partial<SharedBankAccount> | null
): PaymentInstructionDto {
  const bankBin = bank?.bankBin?.trim() || env.BANK_BIN
  const bankName = bank?.bankName?.trim() || env.BANK_NAME
  const accountNumber = bank?.accountNumber?.trim() || env.BANK_ACCOUNT_NUMBER
  const accountName = bank?.accountName?.trim() || env.BANK_ACCOUNT_NAME
  const transferContent = buildTransferContent(orderCode)
  const params = new URLSearchParams({ amount: String(amount), addInfo: transferContent, accountName })
  return {
    bankBin,
    bankName,
    accountNumber,
    accountName,
    amount,
    transferContent,
    // Ảnh QR động của VietQR: app ngân hàng quét là điền sẵn số tiền + nội dung (để trống nếu chưa thiết lập bank)
    qrImageUrl:
      bankBin && accountNumber
        ? `https://img.vietqr.io/image/${bankBin}-${accountNumber}-compact2.png?${params.toString()}`
        : '',
  }
}

type AmountSource = {
  subTotal: Prisma.Decimal
  discountAmount: Prisma.Decimal
  shippingFee: Prisma.Decimal
  totalAmount: Prisma.Decimal
  depositAmount: Prisma.Decimal
  paidAmount: Prisma.Decimal
}

function toAmounts(order: AmountSource): OrderAmountsDto {
  const totalAmount = toVnd(order.totalAmount)
  const paidAmount = toVnd(order.paidAmount)
  return {
    subTotal: toVnd(order.subTotal),
    discountAmount: toVnd(order.discountAmount),
    shippingFee: toVnd(order.shippingFee),
    totalAmount,
    prepayAmount: toVnd(order.depositAmount),
    paidAmount,
    balanceDue: Math.max(0, totalAmount - paidAmount),
  }
}

/** Còn phải chuyển khoản trước bao nhiêu (0 khi đã đủ / đơn hủy / COD) */
function outstandingPrepay(order: AmountSource & { orderStatus: string }): number {
  if (order.orderStatus === 'CANCELLED' || order.orderStatus === 'REFUNDED') return 0
  return Math.max(0, toVnd(order.depositAmount) - toVnd(order.paidAmount))
}

function asPaymentMethod(value: string): PaymentMethod {
  return value === 'BANK_TRANSFER' || value === 'DEPOSIT' ? value : 'COD'
}

// ─── Đặt hàng ──────────────────────────────────────────────────────────────────

type ResolvedLine = {
  productId: string
  materialIds: string[]
  variantId: string | null
  productName: string
  variantName: string | null
  sku: string | null
  quantity: number
  unitPrice: number
  originalUnitPrice: number
  sizePricingSnapshot?: SizePricingSnapshot
  saleEventId: string | null
  saleQuota: number | null
  stacksWithVoucher?: boolean
  isCustomFit: boolean
  measurements: OrderMeasurementsInput | undefined
  customNote: string | null
  leadTimeDays: number
  bespokeConfig?: BespokeConfig
}

type SizePricingSnapshot = {
  chartId: string
  columns: SizeChartColumnData[]
  surchargeType: 'PERCENTAGE' | 'FIXED_AMOUNT' | null
  surchargeValue: number | null
  extraFabric: number | null
  basePrice: number
  surcharge: number
  extraFabricMeters: number
  bigsizeKeys: string[]
}

const sizePricingSelect = {
  id: true, isActive: true, bigsizeSurchargeType: true, bigsizeSurchargeValue: true, bigsizeExtraFabric: true,
  columns: { select: { key: true, validMin: true, validMax: true, bigsizeFrom: true } },
} satisfies Prisma.SizeChartSelect

function resolveSizePricing(chart: Prisma.SizeChartGetPayload<{ select: typeof sizePricingSelect }> | null, measurements: MeasurementInput | undefined, basePrice: number): SizePricingSnapshot | undefined {
  if (!chart) return undefined
  const columns = chart.columns.flatMap((column) => isMeasurementKey(column.key) ? [{ ...column, key: column.key }] : [])
  const rules = {
    columns,
    surchargeType: chart.bigsizeSurchargeType,
    surchargeValue: chart.bigsizeSurchargeValue === null ? null : Number(chart.bigsizeSurchargeValue),
    extraFabric: chart.bigsizeExtraFabric === null ? null : Number(chart.bigsizeExtraFabric),
  }
  if (validateMeasurements(rules, measurements ?? {}).length) throw new AppError(400, 'MEASUREMENT_OUT_OF_RANGE')
  const quote = quoteBigsize(rules, measurements ?? {}, basePrice)
  return { chartId: chart.id, ...rules, basePrice, surcharge: quote.surcharge, extraFabricMeters: quote.extraFabric, bigsizeKeys: quote.keys }
}

const BESPOKE_STYLE_LABELS: Record<BespokeConfig['style'], string> = {
  traditional: 'Truyền thống',
  modern: 'Cách tân',
  loose: 'Áo dài suông',
  fivePanel: 'Ngũ thân',
}

const BESPOKE_FABRIC_LABELS: Record<BespokeConfig['fabric'], string> = {
  chiffon: 'Voan',
  satin: 'Lụa satin',
  silk: 'Lụa tơ tằm',
  velvet: 'Nhung',
  brocade: 'Gấm',
}

const BESPOKE_COLOR_LABELS: Record<BespokeConfig['color'], string> = {
  burgundy: 'Đỏ đô',
  vermilion: 'Đỏ son',
  ochre: 'Vàng hoàng thổ',
  blush: 'Hồng phấn',
  ivory: 'Trắng ngà',
  jade: 'Xanh ngọc',
  indigo: 'Xanh chàm',
  black: 'Đen tuyền',
}

const BESPOKE_DECORATION_LABELS: Record<BespokeConfig['decoration'], string> = {
  plain: 'Trơn',
  print: 'In họa tiết',
  embroidery: 'Thêu tay',
  beading: 'Đính kết',
}

const BESPOKE_MOTIF_LABELS: Record<BespokeConfig['motif'], string> = {
  lotus: 'Hoa sen',
  apricot: 'Hoa mai',
  peach: 'Hoa đào',
  phoenix: 'Phượng',
}

const BESPOKE_PANTS_LABELS: Record<BespokeConfig['pants'], string> = {
  silk: 'Quần lụa',
  wide: 'Quần ống rộng',
  skirt: 'Chân váy',
  none: 'Chỉ may áo',
}

function describeBespoke(config: BespokeConfig): string {
  const decoration =
    config.decoration === 'embroidery'
      ? `${BESPOKE_DECORATION_LABELS.embroidery} (${BESPOKE_MOTIF_LABELS[config.motif]})`
      : BESPOKE_DECORATION_LABELS[config.decoration]
  const size =
    config.measureMode === 'standard'
      ? `Size ${config.size}`
      : config.measureMode === 'custom'
        ? 'Số đo riêng'
        : 'Đo tại tiệm'
  const parts = [
    BESPOKE_STYLE_LABELS[config.style],
    BESPOKE_FABRIC_LABELS[config.fabric],
    BESPOKE_COLOR_LABELS[config.color],
    decoration,
    BESPOKE_PANTS_LABELS[config.pants],
    size,
  ]
  if (config.timeline === 'rush') parts.push('May gấp')
  return parts.join(' · ')
}

/**
 * Tính lại từng dòng từ DB — KHÔNG dùng giá / tên client gửi. Sản phẩm không có trong DB (dữ liệu mock storefront)
 * → ORDER_ITEM_UNAVAILABLE.
 */
async function resolveLines(lines: OrderLineInput[], now: Date): Promise<ResolvedLine[]> {
  const slugs = [...new Set(lines.map((line) => (line.bespoke ? BESPOKE_PRODUCT_SLUG : line.productSlug)))]
  const [products, activeSales] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, slug: { in: slugs }, OR: [PUBLIC_PRODUCT_WHERE, { slug: BESPOKE_PRODUCT_SLUG }] },
      include: {
        variants: true,
        category: { select: { id: true, parentId: true, defaultSizeChart: { select: sizePricingSelect } } },
        sizeChart: { select: sizePricingSelect },
        collections: { select: { collectionId: true } },
      },
    }),
    readActiveSales(now),
  ])
  const bySlug = new Map(products.map((product) => [product.slug, product]))
  const usableIds = await readUsableProductMaterials(products)

  return lines.map((line) => {
    const product = bySlug.get(line.bespoke ? BESPOKE_PRODUCT_SLUG : line.productSlug)
    if (!product || (product.slug === BESPOKE_PRODUCT_SLUG && !line.bespoke)) throw new AppError(400, 'ORDER_ITEM_UNAVAILABLE')
    const chart = product.sizeChart?.isActive ? product.sizeChart : product.category.defaultSizeChart?.isActive ? product.category.defaultSizeChart : null

    if (line.bespoke) {
      if (!productMaterialsUsable(product, usableIds)) throw new AppError(409, 'MATERIAL_UNAVAILABLE')
      const config = line.bespoke
      if (config.measureMode === 'custom' && !line.measurements) throw new AppError(400, 'MEASUREMENT_REQUIRED')
      const quote = quoteBespoke(config)
      const sizePricing = resolveSizePricing(chart, config.measureMode === 'custom' ? line.measurements : undefined, quote.total)
      return {
        productId: product.id,
        materialIds: productMaterialIds(product.materialId, product.setItems),
        variantId: null,
        productName: product.name,
        variantName: describeBespoke(config),
        sku: null,
        quantity: line.quantity,
        unitPrice: quote.total + (sizePricing?.surcharge ?? 0),
        originalUnitPrice: quote.total + (sizePricing?.surcharge ?? 0),
        sizePricingSnapshot: sizePricing,
        saleEventId: null,
        saleQuota: null,
        isCustomFit: true,
        measurements: config.measureMode === 'custom' ? line.measurements : undefined,
        customNote: line.customNote ?? null,
        leadTimeDays: quote.maxDays,
        bespokeConfig: config,
      }
    }

    const wantsCustomFit = Boolean(line.measurements) || product.saleMode === 'CUSTOM'
    if (wantsCustomFit && !productMaterialsUsable(product, usableIds)) throw new AppError(409, 'MATERIAL_UNAVAILABLE')
    if (wantsCustomFit && !product.isCustomFit && product.saleMode !== 'CUSTOM') {
      throw new AppError(400, 'ORDER_ITEM_NOT_CUSTOMIZABLE')
    }

    const variant = wantsCustomFit
      ? (product.variants.find((item) => item.size === 'CUSTOM' && (!line.color || item.color === line.color)) ??
        product.variants.find((item) => item.size === 'CUSTOM' && !item.color) ?? null)
      : (product.variants.find((item) => item.size === line.size && (!line.color || item.color === line.color)) ??
        (product.variants.length === 0 ? null : undefined))
    if (variant === undefined) throw new AppError(400, 'ORDER_ITEM_UNAVAILABLE')
    if (!wantsCustomFit && variant && variant.stock < line.quantity) throw new AppError(409, 'ORDER_ITEM_OUT_OF_STOCK')

    const baseUnitPrice = toVnd(variant?.price ?? product.basePrice)
    const sale = resolveCatalogPrice(product, activeSales, baseUnitPrice, line.quantity, wantsCustomFit)
    const sizePricing = wantsCustomFit ? resolveSizePricing(chart, line.measurements, baseUnitPrice) : undefined

    return {
      productId: product.id,
      materialIds: wantsCustomFit ? productMaterialIds(product.materialId, product.setItems) : [],
      variantId: variant?.id ?? null,
      productName: product.name,
      variantName: wantsCustomFit ? 'May đo' : [variant?.color, variant?.size].filter(Boolean).join(' / ') || null,
      sku: variant?.sku ?? null,
      quantity: line.quantity,
      unitPrice: sale.price + (sizePricing?.surcharge ?? 0),
      originalUnitPrice: baseUnitPrice + (sizePricing?.surcharge ?? 0),
      sizePricingSnapshot: sizePricing,
      saleEventId: sale.saleId,
      saleQuota: sale.quota,
      stacksWithVoucher: sale.stacksWithVoucher,
      isCustomFit: wantsCustomFit,
      measurements: wantsCustomFit ? line.measurements : undefined,
      customNote: line.customNote ?? null,
      leadTimeDays: product.leadTimeDays ?? 10,
    }
  })
}

async function resolveDelivery(
  input: Omit<QuoteOrderInput, 'items' | 'phone'>,
  policy: SharedShippingPaymentPolicy | null,
  locations: StoreLocation[],
  now: Date,
): Promise<{ shipping: ShippingInput; pickupLocationId: string | null; pickupName: string }> {
  if (input.pickupLocationId || input.pickup) {
    const eligible = pickupLocations(policy, locations)
    const location = input.pickupLocationId ? eligible.find((item) => item.id === input.pickupLocationId) : eligible[0]
    if (!location) throw new AppError(400, 'ORDER_PICKUP_UNAVAILABLE')
    return {
      shipping: { province: location.provinceName, district: '', ward: location.wardName, addressLine: location.streetVi || location.streetEn },
      pickupLocationId: location.id,
      pickupName: location.nameVi || location.nameEn,
    }
  }

  if (isStoreDeliveryPaused(policy?.deliveryPause ?? null, now)) throw new AppError(409, 'ORDER_DELIVERY_PAUSED')
  const shipping = input.shipping
  if (!shipping) throw new AppError(400, 'ADDRESS_LINE_REQUIRED')
  const province = VIETNAM_PROVINCES.find((item) => shipping.provinceCode
    ? item.code === shipping.provinceCode
    : item.name === shipping.province || item.fullName === shipping.province)
  if ((shipping.provinceCode || shipping.wardCode) && !province) throw new AppError(400, 'ORDER_SHIPPING_AREA_INVALID')
  if (!province) return { shipping, pickupLocationId: null, pickupName: '' }

  const ward = shipping.wardCode ? (await loadShippingWards(province.code)).find((item) => item.code === shipping.wardCode) : null
  if (shipping.wardCode && !ward) throw new AppError(400, 'ORDER_SHIPPING_AREA_INVALID')
  return {
    shipping: { ...shipping, province: province.name, provinceCode: province.code, ward: ward?.name ?? shipping.ward },
    pickupLocationId: null,
    pickupName: '',
  }
}

async function prepareCheckout(input: QuoteOrderInput, userId: string | undefined, now: Date) {
  const [lines, { policy }, user, locations] = await Promise.all([
    resolveLines(input.items, now),
    loadShippingPolicy(),
    userId ? prisma.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerifiedAt: true } }) : null,
    loadStoreLocations(),
  ])
  const destination = await resolveDelivery(input, policy, locations, now)
  return {
    ...destination,
    policy: policy && { ...policy, shopDelivery: resolveShopDelivery(policy.shopDelivery, locations) },
    lines,
    hasTailored: lines.some((line) => line.isCustomFit),
    subtotal: lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
    items: lines.reduce((sum, line) => sum + line.quantity, 0),
    verifiedPhone: Boolean(user?.phoneVerifiedAt && user.phone && normalizeVietnamPhone(user.phone) === normalizeVietnamPhone(input.phone)),
  }
}

function calculateOrderQuote(checkout: Awaited<ReturnType<typeof prepareCheckout>>, discountAmount = 0): OrderQuoteDto {
  const { policy, subtotal, hasTailored, items, shipping, pickupLocationId, verifiedPhone } = checkout
  const discountedSubtotal = Math.max(0, subtotal - discountAmount)
  const delivery = policy ? quoteDomesticShipping(policy, {
    provinceCode: shipping.provinceCode ?? '',
    wardCode: shipping.wardCode,
    subtotal: discountedSubtotal,
    items,
    hasTailored,
    pickup: Boolean(pickupLocationId),
  }) : null
  const shippingFee = delivery?.fee ?? STANDARD_SHIPPING_FEE
  const total = discountedSubtotal + shippingFee
  const depositThreshold = policy?.deposit.requiredAbove ?? null
  const methods = policy
    ? resolvePaymentOptions(policy, { total, hasTailored, verifiedPhone }).filter((option) => !option.block).map((option) => option.method)
    : PAYMENT_METHODS.filter((method) => isPaymentMethodAllowed(method, hasTailored))
  const paymentOptions = methods
    .filter((method) => method !== 'DEPOSIT' || hasTailored || (depositThreshold !== null && total >= depositThreshold))
    .map((method) => ({ method, customerNote: policy?.methods.find((option) => option.method === method)?.customerNote ?? '' }))
  return {
    subtotal,
    discountAmount,
    shippingFee,
    total,
    hasTailored,
    delivery: {
      mode: delivery?.mode === 'PICKUP' || delivery?.mode === 'SHOP_DELIVERY' ? delivery.mode : 'FALLBACK',
      etaMinDays: delivery?.etaMinDays ?? null,
      etaMaxDays: delivery?.etaMaxDays ?? null,
    },
    paymentOptions,
    depositPercent: policy?.deposit.percent ?? DEPOSIT_PERCENT_DEFAULT,
  }
}

/** Kiểm tra coupon theo cùng điều kiện ở báo giá và tạo đơn. */
async function resolveCheckoutVoucher(
  checkout: Awaited<ReturnType<typeof prepareCheckout>>,
  voucherCode: string | undefined,
  email: string | undefined,
  phone: string,
  userId: string | undefined,
  now: Date,
) {
  if (!voucherCode?.trim()) return { voucherId: null, voucherUsageLimit: null, voucherCustomerLimit: null, customerUses: null, discountAmount: 0 }
  if (checkout.lines.some((line) => line.stacksWithVoucher === false)) throw new AppError(400, 'VOUCHER_NOT_STACKABLE')
  const { subtotal: subTotal, hasTailored: isTailored } = checkout
  const code = normalizeVoucherCode(voucherCode)
  const voucher = await prisma.voucher.findUnique({ where: { code } })
  if (!voucher) throw new AppError(400, 'VOUCHER_NOT_FOUND')

  const customerFilters: Prisma.OrderWhereInput[] = [{ customerPhone: phone }]
  if (email) customerFilters.push({ customerEmail: email })
  if (userId) customerFilters.unshift({ userId })
  const customerUses = { voucherId: voucher.id, orderStatus: { notIn: ['CANCELLED', 'REFUNDED'] }, OR: customerFilters } satisfies Prisma.OrderWhereInput
  const customerUsedCount = voucher.perCustomerLimit !== null ? await prisma.order.count({ where: customerUses }) : 0

  const evaluation = evaluateVoucherForOrder(
    {
      code: voucher.code,
      discountType: voucher.discountType,
      value: toVnd(voucher.value),
      minOrderValue: voucher.minOrderValue !== null ? toVnd(voucher.minOrderValue) : null,
      maxDiscount: voucher.maxDiscount !== null ? toVnd(voucher.maxDiscount) : null,
      isActive: voucher.isActive,
      startDate: voucher.startDate.toISOString(),
      endDate: voucher.endDate.toISOString(),
      usageLimit: voucher.usageLimit,
      usedCount: voucher.usedCount,
      perCustomerLimit: voucher.perCustomerLimit,
      excludeCustom: voucher.excludeCustom,
    },
    { subTotal, shippingFee: calculateOrderQuote(checkout).shippingFee, isTailored, customerUsedCount, now: now.toISOString() }
  )
  if (!evaluation.applicable) throw new AppError(400, evaluation.reason)

  return { voucherId: voucher.id, voucherUsageLimit: voucher.usageLimit, voucherCustomerLimit: voucher.perCustomerLimit,
    customerUses, discountAmount: evaluation.discountAmount }
}

/** Báo giá theo dữ liệu hiện tại, không tạo đơn hoặc giữ tồn kho. */
export async function quoteOrder(input: QuoteOrderInput, userId?: string): Promise<OrderQuoteDto> {
  const now = new Date()
  const checkout = await prepareCheckout(input, userId, now)
  const { discountAmount } = await resolveCheckoutVoucher(
    checkout, input.voucherCode, input.email && normalizeEmail(input.email), normalizeVietnamPhone(input.phone) ?? input.phone, userId, now,
  )
  return calculateOrderQuote(checkout, discountAmount)
}

/**
 * Gửi link tra cứu qua email + SMS (dev: mock in ra console). Lỗi gửi không làm hỏng đơn đã tạo.
 */
async function notifyOrderPlaced(params: { orderCode: string; email: string; phone: string; token: string; locale: string }) {
  const link = `${env.FRONTEND_URL.replace(/\/$/, '')}/${params.locale}/orders/track?token=${params.token}`
  try {
    await mailProvider.sendMail({
      to: params.email,
      subject: `Thiên Canh — đơn ${params.orderCode}`,
      text: `Cảm ơn bạn đã đặt áo ở Thiên Canh. Mã đơn: ${params.orderCode}. Theo dõi tiến độ: ${link}`,
      html: `<div style="font-family: Georgia, serif; color: #2b1d1d; padding: 20px">
        <h2>Cảm ơn bạn đã gửi gắm tà áo cho Thiên Canh</h2>
        <p>Mã đơn của bạn: <strong>${params.orderCode}</strong></p>
        <p><a href="${link}">Theo dõi tiến độ may</a> — link chỉ để xem; muốn sửa số đo hay địa chỉ, tiệm sẽ gửi mã xác minh tới số điện thoại của đơn.</p>
      </div>`,
    })
    await smsProvider.sendSms(params.phone, `THIENCANH: don ${params.orderCode} da duoc ghi nhan. Theo doi: ${link}`)
  } catch (error) {
    console.error('[Orders] Gửi thông báo đơn thất bại:', error instanceof Error ? error.message : error)
  }
}

/**
 * Tạo đơn (khách vãng lai hoặc đã đăng nhập). Server tính lại toàn bộ tiền; đơn may đo bắt buộc cọc / chuyển khoản.
 * Trả mã đơn + token gốc của link tra cứu (chỉ trả MỘT lần).
 */
export async function placeOrder(input: PlaceOrderInput, userId?: string): Promise<PlaceOrderResultDto> {
  const now = new Date()
  const checkout = await prepareCheckout({ ...input, phone: input.customer.phone }, userId, now)
  const { lines, subtotal: subTotal, hasTailored: isTailored } = checkout

  if (!isPaymentMethodAllowed(input.paymentMethod, isTailored)) {
    throw new AppError(400, 'ORDER_TAILORED_REQUIRES_DEPOSIT')
  }

  const email = normalizeEmail(input.customer.email)
  const phone = normalizeVietnamPhone(input.customer.phone) ?? input.customer.phone

  const {
    voucherId, voucherUsageLimit, voucherCustomerLimit, customerUses, discountAmount,
  } = await resolveCheckoutVoucher(checkout, input.voucherCode, email, phone, userId, now)

  const { total: totalAmount, shippingFee, paymentOptions, depositPercent } = calculateOrderQuote(checkout, discountAmount)
  if (input.expectedTotal !== undefined && input.expectedTotal !== totalAmount) throw new AppError(409, 'ORDER_QUOTE_CHANGED')
  if (!paymentOptions.some((option) => option.method === input.paymentMethod)) throw new AppError(400, 'ORDER_PAYMENT_METHOD_INVALID')

  const effectiveDepositPercent = input.depositPercent ?? depositPercent
  const prepay = computePrepayAmount(totalAmount, input.paymentMethod, effectiveDepositPercent)
  const leadDays = isTailored ? Math.max(...lines.filter((line) => line.isCustomFit).map((line) => line.leadTimeDays)) : null
  const shippingDetail: ShippingDetail = {
    ...checkout.shipping,
    ...(checkout.pickupLocationId ? { pickupLocationId: checkout.pickupLocationId } : {}),
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const orderCode = generateOrderCode()
    try {
      const token = await prisma.$transaction(async (tx) => {
        const materialIds = [...new Set(lines.flatMap((line) => line.materialIds))].sort()
        if (materialIds.length) {
          await tx.$queryRaw`SELECT "id" FROM "Material" WHERE "id" IN (${Prisma.join(materialIds)}) ORDER BY "id" FOR SHARE`
        }
        const availableMaterials = await tx.material.findMany({
          where: { id: { in: materialIds }, status: { in: ['READY', 'PUBLISHED'] } },
          select: { id: true, code: true, name: true, nameEn: true, metersPerTop: true, metersPerPants: true },
        })
        if (availableMaterials.length !== materialIds.length) throw new AppError(409, 'MATERIAL_UNAVAILABLE')
        // Trừ tồn kho có điều kiện (stock >= qty) — hai người mua món cuối cùng thì chỉ một người thành công
        for (const line of [...lines].sort((a, b) => (a.variantId ?? '').localeCompare(b.variantId ?? ''))) {
          if (line.isCustomFit || !line.variantId) continue
          const updated = await tx.productVariant.updateMany({
            where: { id: line.variantId, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          })
          if (updated.count === 0) throw new AppError(409, 'ORDER_ITEM_OUT_OF_STOCK')
        }

        // Tăng lượt dùng voucher nguyên tử theo usageLimit
        if (voucherId) {
          const bumped = await tx.voucher.updateMany({
            where:
              voucherUsageLimit !== null
                ? { id: voucherId, isActive: true, usedCount: { lt: voucherUsageLimit } }
                : { id: voucherId, isActive: true },
            data: { usedCount: { increment: 1 } },
          })
          if (bumped.count === 0) throw new AppError(409, 'VOUCHER_USAGE_LIMIT_REACHED')
          if (voucherCustomerLimit !== null && customerUses && await tx.order.count({ where: customerUses }) >= voucherCustomerLimit) {
            throw new AppError(409, 'VOUCHER_CUSTOMER_LIMIT_REACHED')
          }
        }

        // Cập nhật số suất sale đã bán cho từng dòng áp chương trình sale
        for (const line of lines) {
          if (!line.saleEventId) continue
          if (line.saleQuota !== null) {
            const bumped = await tx.saleEventProduct.updateMany({
              where: {
                saleEventId: line.saleEventId,
                productId: line.productId,
                sold: { lte: line.saleQuota - line.quantity },
              },
              data: { sold: { increment: line.quantity } },
            })
            if (bumped.count === 0) throw new AppError(409, 'SALE_EVENT_QUOTA_EXCEEDED')
          } else {
            await tx.saleEventProduct.upsert({
              where: { saleEventId_productId: { saleEventId: line.saleEventId, productId: line.productId } },
              create: { saleEventId: line.saleEventId, productId: line.productId, sold: line.quantity },
              update: { sold: { increment: line.quantity } },
            })
          }
        }

        const order = await tx.order.create({
          data: {
            orderNumber: orderCode,
            userId: userId ?? null,
            customerName: input.customer.fullName,
            customerEmail: email,
            customerPhone: phone,
            shippingAddress: [checkout.pickupName, formatAddress(shippingDetail)].filter(Boolean).join(' · '),
            shippingDetail: { ...shippingDetail },
            stockReserved: lines.some((line) => !line.isCustomFit && line.variantId !== null),
            reservationExpiresAt: input.paymentMethod === 'COD' ? null : new Date(now.getTime() + UNPAID_RESERVATION_TIMEOUT_MS),
            note: input.note || null,
            subTotal,
            discountAmount,
            shippingFee,
            totalAmount,
            depositAmount: prepay,
            depositPercent: input.paymentMethod === 'DEPOSIT' ? effectiveDepositPercent : null,
            voucherId,
            isTailored,
            paymentMethod: input.paymentMethod,
            dueDate: leadDays ? new Date(Date.now() + leadDays * 24 * 60 * 60 * 1000) : null,
            items: {
              create: lines.map((line): Prisma.OrderItemUncheckedCreateWithoutOrderInput => ({
                productId: line.productId,
                variantId: line.variantId,
                productName: line.productName,
                variantName: line.variantName,
                sku: line.sku,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
                originalUnitPrice: line.originalUnitPrice,
                totalPrice: line.unitPrice * line.quantity,
                saleEventId: line.saleEventId,
                isCustomFit: line.isCustomFit,
                tailoringStatus: line.isCustomFit ? 'WAITING_FABRIC' : 'NOT_APPLICABLE',
                ...(line.isCustomFit ? {
                  materialSnapshot: availableMaterials.filter((material) => line.materialIds.includes(material.id)).map((material) => ({
                    ...material,
                    metersPerTop: material.metersPerTop === null ? null : Number(material.metersPerTop),
                    metersPerPants: material.metersPerPants === null ? null : Number(material.metersPerPants),
                  })),
                  leadTimeDays: line.leadTimeDays,
                  ...(line.bespokeConfig ? { bespokeConfig: { ...line.bespokeConfig } } : {}),
                  ...(line.sizePricingSnapshot ? { sizePricingSnapshot: { ...line.sizePricingSnapshot, columns: line.sizePricingSnapshot.columns.map((column) => ({ ...column })) } } : {}),
                } : {}),
                customNote: line.customNote,
                ...measurementColumns(line.measurements),
              })),
            },
          },
        })
        return createOrderAccessToken(order.id, tx)
      }, PLACE_ORDER_TX_OPTIONS)

      void notifyOrderPlaced({ orderCode, email: normalizeEmail(input.customer.email), phone, token, locale: input.locale })
      return { orderCode, accessToken: token }
    } catch (error) {
      // Trùng mã đơn (rất hiếm) → sinh mã khác
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') continue
      throw error
    }
  }
  throw new AppError(500, 'ORDER_CREATE_FAILED')
}

// ─── Đọc đơn ───────────────────────────────────────────────────────────────────

const timelineInclude = {
  items: { orderBy: { createdAt: 'asc' }, include: { product: { select: { images: true } } } },
  tailoringLogs: { orderBy: { createdAt: 'asc' }, include: { orderItem: { select: { productName: true } } } },
  appointments: { orderBy: { scheduledAt: 'asc' }, where: { status: { not: 'CANCELLED' } } },
} satisfies Prisma.OrderInclude

type TimelineOrder = Prisma.OrderGetPayload<{ include: typeof timelineInclude }>

async function loadTimelineOrder(where: Prisma.OrderWhereUniqueInput): Promise<TimelineOrder | null> {
  return prisma.order.findUnique({ where, include: timelineInclude })
}

async function toTimeline(order: TimelineOrder): Promise<OrderTimelineDto> {
  const tailoredItems = order.items.filter((item) => item.isCustomFit)
  const progress = resolveTrackingProgress(
    order.orderStatus,
    order.items.map((item) => item.tailoringStatus)
  )

  // Mốc của mỗi bước = lần đầu xưởng ghi nhận bước đó
  const stepDates: (string | null)[] = TRACKING_STEPS.map(() => null)
  stepDates[0] = order.createdAt.toISOString()
  for (const log of order.tailoringLogs) {
    const step = tailoringStepIndex(log.status)
    if (step > 0 && !stepDates[step]) stepDates[step] = log.createdAt.toISOString()
  }
  if (progress.currentStep >= 4 && !stepDates[4]) stepDates[4] = order.updatedAt.toISOString()

  const orderEditable = (ADDRESS_EDITABLE_STATUSES as readonly string[]).includes(order.orderStatus) && !readShippingDetail(order.shippingDetail)?.pickupLocationId
  const measurementsEditable = (MEASUREMENT_EDITABLE_ORDER_STATUSES as readonly string[]).includes(order.orderStatus)
  const prepayDue = outstandingPrepay(order)
  const { policy } = prepayDue > 0 ? await loadShippingPolicy() : { policy: null }

  return {
    orderCode: order.orderNumber,
    createdAt: order.createdAt.toISOString(),
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    paymentMethod: asPaymentMethod(order.paymentMethod),
    isTailored: order.isTailored,
    dueDate: order.dueDate?.toISOString() ?? null,
    progress,
    stepDates,
    customerName: order.customerName,
    maskedPhone: maskPhone(order.customerPhone),
    shippingAddress: order.shippingAddress,
    shippingDetail: readShippingDetail(order.shippingDetail),
    canEditAddress: orderEditable,
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      image: item.product.images[0] ?? null,
      quantity: item.quantity,
      unitPrice: toVnd(item.unitPrice),
      totalPrice: toVnd(item.totalPrice),
      isCustomFit: item.isCustomFit,
      tailoringStatus: item.tailoringStatus,
      measurements: pickMeasurements(item),
      customNote: item.customNote,
      canEditMeasurements:
        item.isCustomFit &&
        measurementsEditable &&
        (MEASUREMENT_EDITABLE_TAILORING as readonly string[]).includes(item.tailoringStatus),
    })),
    events: order.tailoringLogs.map((log) => ({
      id: log.id,
      step: TRACKING_STEPS[tailoringStepIndex(log.status)],
      status: log.status,
      note: log.note,
      images: log.images,
      createdAt: log.createdAt.toISOString(),
      itemName: tailoredItems.length > 1 ? (log.orderItem?.productName ?? null) : null,
    })),
    // Không trả ghi chú nội bộ của lịch hẹn
    appointments: order.appointments.map((appointment) => ({
      id: appointment.id,
      type: appointment.type,
      status: appointment.status,
      scheduledAt: appointment.scheduledAt.toISOString(),
    })),
    amounts: toAmounts(order),
    payment: prepayDue > 0 ? buildPaymentInstruction(order.orderNumber, prepayDue, policy?.bank) : null,
    isGuestOrder: order.userId === null,
  }
}

/**
 * Cơ chế A — tra cứu bằng mã đơn + SĐT/email. Sai mã hay sai liên hệ đều trả CÙNG một lỗi để không dò được đơn tồn tại.
 */
export async function lookupOrder(input: LookupOrderInput): Promise<OrderLookupDto> {
  const order = await prisma.order.findUnique({
    where: { orderNumber: input.orderCode },
    include: { items: { orderBy: { createdAt: 'asc' } } },
  })

  if (!order || !matchesOrderContact(order, input.contact)) throw new AppError(404, 'ORDER_LOOKUP_FAILED')

  return {
    orderCode: order.orderNumber,
    createdAt: order.createdAt.toISOString(),
    orderStatus: order.orderStatus,
    isTailored: order.isTailored,
    dueDate: order.dueDate?.toISOString() ?? null,
    progress: resolveTrackingProgress(order.orderStatus, order.items.map((item) => item.tailoringStatus)),
    items: order.items.map((item) => ({
      productName: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      isCustomFit: item.isCustomFit,
    })),
  }
}

/**
 * Tạo phiếu yêu cầu hậu mãi (sửa đồ / đổi / trả / bảo hành) từ storefront công khai.
 * Xác minh bằng mã đơn + SĐT/email (không lộ đơn tồn tại nếu sai). Chỉ mở cho đơn đã giao (DELIVERED).
 */
export async function createAfterSalesTicket(input: CreateAfterSalesTicketInput): Promise<{ requestCode: string }> {
  const order = await prisma.order.findUnique({
    where: { orderNumber: input.orderCode },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: { product: { select: { images: true } } },
      },
    },
  })

  if (!order || !matchesOrderContact(order, input.contact)) {
    throw new AppError(404, 'ORDER_LOOKUP_FAILED')
  }

  if (order.orderStatus !== 'DELIVERED') {
    throw new AppError(409, 'AFTER_SALES_ORDER_NOT_ELIGIBLE')
  }

  const item = order.items[input.itemIndex]
  if (!item) {
    throw new AppError(400, 'AFTER_SALES_ITEM_REQUIRED')
  }

  if (item.isCustomFit && (input.service === 'EXCHANGE' || input.service === 'RETURN')) {
    throw new AppError(400, 'AFTER_SALES_CUSTOM_FIT_NOT_ALLOWED')
  }

  const existingOpen = await prisma.returnTicket.findFirst({
    where: {
      orderItemId: item.id,
      service: input.service,
      status: { in: ['NEW', 'ACCEPTED', 'RECEIVED', 'READY'] },
    },
    select: { id: true },
  })
  if (existingOpen) {
    throw new AppError(409, 'AFTER_SALES_DUPLICATE_OPEN')
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateReturnTicketCode()
    try {
      const created = await prisma.returnTicket.create({
        data: {
          code,
          service: input.service,
          reason: input.reason,
          description: input.description,
          status: 'NEW',
          orderId: order.id,
          orderItemId: item.id,
          orderCode: order.orderNumber,
          productName: item.productName,
          variantName: item.variantName,
          image: item.product.images[0] ?? null,
          isCustomFit: item.isCustomFit,
          itemPrice: item.unitPrice,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          handover: input.handover,
          fee: 0,
          photoCount: input.photoCount,
          deliveredAt: order.updatedAt,
          events: {
            create: {
              kind: 'SUBMITTED',
              actorName: order.customerName,
              note: null,
            },
          },
        },
        select: { code: true },
      })
      return { requestCode: created.code }
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') continue
      throw error
    }
  }

  throw new AppError(500, 'AFTER_SALES_CREATE_FAILED')
}

/** Cơ chế B — timeline đầy đủ qua magic link */
export async function getTimelineByToken(token: string): Promise<OrderTimelineDto> {
  const orderId = await resolveOrderAccessToken(token)
  const order = await loadTimelineOrder({ id: orderId })
  if (!order) throw new AppError(404, 'ORDER_LINK_INVALID')
  return toTimeline(order)
}

// ─── OTP & sửa đơn ─────────────────────────────────────────────────────────────

function editGrantKey(grant: string) {
  return `order-edit:${hashToken(grant)}`
}

/**
 * Gửi OTP tới SĐT của đơn (sửa đơn hoặc tạo tài khoản từ đơn). Mã gắn với orderId.
 */
export async function sendOrderOtp(token: string, purpose: 'EDIT' | 'CLAIM'): Promise<SendOtpResult & { maskedPhone: string }> {
  const orderId = await resolveOrderAccessToken(token)
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, customerPhone: true, userId: true } })
  if (!order) throw new AppError(404, 'ORDER_LINK_INVALID')
  if (purpose === 'CLAIM' && order.userId) throw new AppError(409, 'ORDER_ALREADY_LINKED')

  const phone = normalizeVietnamPhone(order.customerPhone)
  if (!phone) throw new AppError(400, 'INVALID_PHONE_NUMBER')

  const result = await deliverOtp(phone, purpose === 'EDIT' ? 'ORDER_EDIT' : 'ORDER_CLAIM', order.id)
  return { ...result, maskedPhone: maskPhone(phone) }
}

/** Nhập đúng OTP → cấp phiên sửa đơn 15 phút (chuỗi ngẫu nhiên, Redis chỉ giữ hash) */
export async function verifyOrderEdit(token: string, code: string) {
  const orderId = await resolveOrderAccessToken(token)
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, customerPhone: true } })
  if (!order) throw new AppError(404, 'ORDER_LINK_INVALID')

  await verifyOtp(order.customerPhone, 'ORDER_EDIT', code, order.id)

  const editToken = randomBytes(24).toString('base64url')
  await redis.set(editGrantKey(editToken), order.id, 'EX', EDIT_GRANT_TTL_SECONDS)
  return { editToken, ttl: EDIT_GRANT_TTL_SECONDS }
}

async function assertEditGrant(token: string, editToken: string): Promise<string> {
  const orderId = await resolveOrderAccessToken(token)
  const grantedOrderId = await redis.get(editGrantKey(editToken))
  if (grantedOrderId !== orderId) throw new AppError(401, 'ORDER_EDIT_SESSION_EXPIRED')
  return orderId
}

export async function updateOrderAddress(input: UpdateOrderAddressInput): Promise<OrderTimelineDto> {
  const orderId = await assertEditGrant(input.token, input.editToken)
  const [order, { policy }, locations] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId }, select: {
      orderStatus: true, shippingDetail: true, subTotal: true, discountAmount: true, shippingFee: true,
      isTailored: true, items: { select: { quantity: true } },
    } }),
    loadShippingPolicy(),
    loadStoreLocations(),
  ])
  if (!order) throw new AppError(404, 'ORDER_LINK_INVALID')
  const prior = readShippingDetail(order.shippingDetail)
  if (!(ADDRESS_EDITABLE_STATUSES as readonly string[]).includes(order.orderStatus) || prior?.pickupLocationId) {
    throw new AppError(409, 'ORDER_ADDRESS_LOCKED')
  }

  const shipping = input.shipping
  const province = VIETNAM_PROVINCES.find((item) => item.name === shipping.province || item.fullName === shipping.province)
  const wardCode = prior?.ward === shipping.ward && province?.code === prior?.provinceCode ? prior?.wardCode : undefined
  // Giá đã chốt trên đơn. Thay đổi làm lệch cước cần tiệm xử lý.
  const nextDetail = { province: shipping.province, district: shipping.district, ward: shipping.ward, addressLine: shipping.addressLine,
    ...(province ? { provinceCode: province.code } : {}), ...(wardCode ? { wardCode } : {}) }
  if (policy && (shipping.province !== prior?.province || shipping.ward !== prior?.ward)) {
    const nextFee = quoteDomesticShipping({ ...policy, shopDelivery: resolveShopDelivery(policy.shopDelivery, locations) }, {
      provinceCode: nextDetail.provinceCode ?? '', wardCode: nextDetail.wardCode,
      subtotal: Math.max(0, toVnd(order.subTotal) - toVnd(order.discountAmount)),
      items: order.items.reduce((total, item) => total + item.quantity, 0),
      hasTailored: order.isTailored, pickup: false,
    }).fee
    if (nextFee !== toVnd(order.shippingFee)) throw new AppError(409, 'ORDER_ADDRESS_SHIPPING_CHANGED')
  }
  const updatedCount = await prisma.order.updateMany({
    where: { id: orderId, orderStatus: order.orderStatus },
    data: { shippingAddress: formatAddress(nextDetail), shippingDetail: nextDetail },
  })
  if (updatedCount.count === 0) throw new AppError(409, 'ORDER_ADDRESS_LOCKED')
  const updated = await loadTimelineOrder({ id: orderId })
  return toTimeline(updated!)
}

export async function updateOrderMeasurements(input: UpdateOrderMeasurementsInput): Promise<OrderTimelineDto> {
  const orderId = await assertEditGrant(input.token, input.editToken)
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
    const item = await tx.orderItem.findFirst({
      where: { id: input.itemId, orderId },
      select: { id: true, isCustomFit: true, tailoringStatus: true, sizePricingSnapshot: true, order: { select: { orderStatus: true } } },
    })
    if (!item || !item.isCustomFit) throw new AppError(404, 'ORDER_ITEM_NOT_FOUND')
    const editable =
      (MEASUREMENT_EDITABLE_ORDER_STATUSES as readonly string[]).includes(item.order.orderStatus) &&
      (MEASUREMENT_EDITABLE_TAILORING as readonly string[]).includes(item.tailoringStatus)
    if (!editable) throw new AppError(409, 'ORDER_MEASUREMENTS_LOCKED')
    const snapshot = sizePricingSnapshotSchema.safeParse(item.sizePricingSnapshot)
    if (item.sizePricingSnapshot !== null && !snapshot.success) throw new AppError(409, 'ORDER_MEASUREMENTS_LOCKED')
    if (snapshot.success) {
      if (validateMeasurements(snapshot.data, input.measurements).length) throw new AppError(400, 'MEASUREMENT_OUT_OF_RANGE')
      const quote = quoteBigsize(snapshot.data, input.measurements, snapshot.data.basePrice)
      if (quote.surcharge !== snapshot.data.surcharge || quote.extraFabric !== snapshot.data.extraFabricMeters) throw new AppError(409, 'ORDER_MEASUREMENTS_PRICE_CHANGED')
      await tx.orderItem.update({ where: { id: item.id }, data: { sizePricingSnapshot: { ...snapshot.data, bigsizeKeys: quote.keys } } })
    }
    await tx.orderItem.update({
      where: { id: item.id },
      data: { ...measurementColumns(input.measurements), customNote: input.customNote ?? null },
    })
  })
  const updated = await loadTimelineOrder({ id: orderId })
  return toTimeline(updated!)
}

// ─── Đơn của khách đã đăng nhập ────────────────────────────────────────────────

/** Danh sách đơn + số lượng theo từng nhóm (số đơn của một khách nhỏ → lọc & phân trang trong bộ nhớ) */
export async function listMyOrders(userId: string, query: ListMyOrdersQuery) {
  const orders = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { items: { orderBy: { createdAt: 'asc' }, include: { product: { select: { images: true } } } } },
  })

  const summaries: CustomerOrderSummaryDto[] = orders.map((order) => {
    const paymentMethod = asPaymentMethod(order.paymentMethod)
    return {
      orderCode: order.orderNumber,
      createdAt: order.createdAt.toISOString(),
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod,
      stage: resolveCustomerOrderStage({ ...order, paymentMethod }),
      isTailored: order.isTailored,
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      previewImages: order.items.map((item) => item.product.images[0]).filter((src): src is string => Boolean(src)).slice(0, 3),
      firstItemName: order.items[0]?.productName ?? '',
      amounts: toAmounts(order),
    }
  })

  const counts: Record<string, number> = { ALL: summaries.length }
  for (const summary of summaries) counts[summary.stage] = (counts[summary.stage] ?? 0) + 1

  const filtered = query.status === 'ALL' ? summaries : summaries.filter((summary) => summary.stage === query.status)
  const totalItems = filtered.length
  const start = (query.page - 1) * query.limit

  return {
    data: filtered.slice(start, start + query.limit),
    meta: { page: query.page, limit: query.limit, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / query.limit)), counts },
  }
}

async function findOwnedOrder(userId: string, orderCode: string) {
  const order = await loadTimelineOrder({ orderNumber: orderCode })
  // Đơn của người khác trả cùng lỗi với đơn không tồn tại
  if (!order || order.userId !== userId) throw new AppError(404, 'ORDER_NOT_FOUND')
  return order
}

export async function getMyOrder(userId: string, orderCode: string): Promise<OrderTimelineDto> {
  return toTimeline(await findOwnedOrder(userId, orderCode))
}

/** Chủ đơn lấy link tra cứu mới (để sửa số đo / địa chỉ qua OTP, hoặc gửi cho người nhận) */
export async function createMyOrderLink(userId: string, orderCode: string) {
  const order = await findOwnedOrder(userId, orderCode)
  return { accessToken: await createOrderAccessToken(order.id) }
}

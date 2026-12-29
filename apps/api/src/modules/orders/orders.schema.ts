import { z } from 'zod'
import { emailSchema, vietnamPhoneSchema, verificationCodeSchema } from '@repo/shared/validation'
import {
  CUSTOMER_ORDER_FILTERS,
  DEPOSIT_PERCENT_MAX,
  DEPOSIT_PERCENT_MIN,
  ORDER_CODE_REGEX,
  ORDER_MEASUREMENT_KEYS,
  PAYMENT_METHODS,
  normalizeOrderCode,
} from '@repo/shared/orders'
import {
  COLLARS,
  COLORS,
  DECORATIONS,
  FABRICS,
  LENGTHS,
  MEASURE_MODES,
  MOTIFS,
  OCCASIONS,
  PANTS,
  SLEEVES,
  STANDARD_SIZES,
  STYLES,
  TIMELINES,
} from '@repo/shared/bespoke'
import { LOCALES } from '@repo/shared'
import { MEASUREMENT_KEYS } from '@repo/shared/sizing'

const ids = <T extends readonly { id: string }[]>(list: T) => list.map((item) => item.id) as [T[number]['id'], ...T[number]['id'][]]

export const MAX_ORDER_LINES = 20
export const MAX_LINE_QUANTITY = 10

const AFTER_SALES_SERVICES = ['ALTERATION', 'EXCHANGE', 'RETURN', 'WARRANTY'] as const
const AFTER_SALES_HANDOVERS = ['STORE', 'POST'] as const
const AFTER_SALES_REASONS: Record<(typeof AFTER_SALES_SERVICES)[number], readonly string[]> = {
  ALTERATION: ['TOO_LOOSE', 'TOO_TIGHT', 'LENGTH', 'SLEEVE', 'OTHER'],
  EXCHANGE: ['WRONG_SIZE', 'CHANGE_COLOR', 'CHANGE_STYLE', 'OTHER'],
  RETURN: ['NOT_AS_DESCRIBED', 'WRONG_ITEM', 'CHANGED_MIND', 'OTHER'],
  WARRANTY: ['SEAM', 'BUTTON_ZIP', 'EMBROIDERY', 'FABRIC_DEFECT', 'OTHER'],
}

const orderCodeSchema = z
  .string()
  .transform(normalizeOrderCode)
  .pipe(z.string().regex(ORDER_CODE_REGEX, 'ORDER_CODE_INVALID'))

/** Token gốc của link tra cứu (base64url 43 ký tự) — đi trong body để không nằm trong log URL */
const accessTokenSchema = z.string().trim().min(20, 'ORDER_LINK_INVALID').max(200, 'ORDER_LINK_INVALID')

/** Số đo (cm / kg) — khoảng rộng để chặn gõ nhầm, thợ may kiểm tra lại khi nhận đơn */
const measurementsSchema = z
  .object(
    Object.fromEntries(
      ORDER_MEASUREMENT_KEYS.map((key) => [key, z.number('MEASUREMENT_OUT_OF_RANGE').min(1, 'MEASUREMENT_OUT_OF_RANGE').max(300, 'MEASUREMENT_OUT_OF_RANGE').optional()])
    ) as Record<(typeof ORDER_MEASUREMENT_KEYS)[number], z.ZodOptional<z.ZodNumber>>
  )
  .strict()

/** Đọc chính sách kích thước đã chốt trên đơn, không lấy chính sách mới từ client. */
export const sizePricingSnapshotSchema = z.object({
  chartId: z.string(),
  columns: z.array(z.object({ key: z.enum(MEASUREMENT_KEYS), validMin: z.number().nullable(), validMax: z.number().nullable(), bigsizeFrom: z.number().nullable() })),
  surchargeType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).nullable(),
  surchargeValue: z.number().nullable(),
  extraFabric: z.number().nullable(),
  basePrice: z.number(),
  surcharge: z.number(),
  extraFabricMeters: z.number(),
  bigsizeKeys: z.array(z.string()),
})

const shippingSchema = z.object({
  province: z.string().trim().min(1, 'PROVINCE_NAME_REQUIRED').max(100),
  district: z.string().trim().max(100).default(''),
  ward: z.string().trim().min(1, 'WARD_NAME_REQUIRED').max(100),
  addressLine: z.string().trim().min(1, 'ADDRESS_LINE_REQUIRED').max(255),
  provinceCode: z.string().trim().max(20).optional(),
  wardCode: z.number().int().positive().optional(),
})

const bespokeSchema = z.object({
  occasion: z.enum(OCCASIONS),
  style: z.enum(ids(STYLES)),
  fabric: z.enum(ids(FABRICS)),
  color: z.enum(ids(COLORS)),
  collar: z.enum(COLLARS),
  sleeve: z.enum(SLEEVES),
  length: z.enum(LENGTHS),
  decoration: z.enum(ids(DECORATIONS)),
  motif: z.enum(MOTIFS),
  pants: z.enum(ids(PANTS)),
  measureMode: z.enum(MEASURE_MODES),
  size: z.enum(STANDARD_SIZES),
  timeline: z.enum(TIMELINES),
})

const orderLineSchema = z.object({
  productSlug: z.string().trim().min(1).max(200),
  size: z.string().trim().max(40).optional(),
  color: z.string().trim().max(60).optional(),
  quantity: z.number().int().min(1, 'ORDER_QUANTITY_INVALID').max(MAX_LINE_QUANTITY, 'ORDER_QUANTITY_INVALID'),
  measurements: measurementsSchema.optional(),
  customNote: z.string().trim().max(500).optional(),
  /** Có cấu hình thiết kế riêng → server gắn vào sản phẩm thiết kế riêng và tự báo giá */
  bespoke: bespokeSchema.optional(),
})

const deliveryFields = {
  shipping: shippingSchema.optional(),
  pickup: z.boolean().optional(),
  pickupLocationId: z.string().trim().min(1).max(80).optional(),
  items: z.array(orderLineSchema).min(1, 'ORDER_EMPTY').max(MAX_ORDER_LINES, 'ORDER_TOO_MANY_ITEMS'),
}

function hasOrderDestination(value: { shipping?: unknown; pickup?: boolean; pickupLocationId?: string }) {
  return Boolean(value.shipping || value.pickup || value.pickupLocationId)
}

export const quoteOrderSchema = z.object({
  body: z.object({
    ...deliveryFields,
    phone: vietnamPhoneSchema,
    email: emailSchema.optional(),
    voucherCode: z.string().trim().max(40).optional(),
  }).refine(hasOrderDestination, { message: 'ADDRESS_LINE_REQUIRED', path: ['shipping'] })
    .refine((value) => !value.voucherCode || Boolean(value.email), { message: 'EMAIL_REQUIRED', path: ['email'] }),
})

export const shippingWardsSchema = z.object({ params: z.object({ provinceCode: z.string().regex(/^[A-Z]{2,3}$/) }) })

export type QuoteOrderInput = z.infer<typeof quoteOrderSchema>['body']

export const placeOrderSchema = z.object({
  body: z.object({
    ...deliveryFields,
    customer: z.object({
      fullName: z.string().trim().min(1, 'RECEIVER_NAME_REQUIRED').max(100),
      phone: z.string().transform((value) => value.replace(/\s+/g, '')).pipe(vietnamPhoneSchema),
      email: emailSchema,
    }),
    voucherCode: z.string().trim().max(40).optional(),
    note: z.string().trim().max(500).optional(),
    expectedTotal: z.number().int().nonnegative().optional(),
    paymentMethod: z.enum(PAYMENT_METHODS, 'ORDER_PAYMENT_METHOD_INVALID'),
    depositPercent: z.number().int().min(DEPOSIT_PERCENT_MIN, 'ORDER_DEPOSIT_PERCENT_INVALID').max(DEPOSIT_PERCENT_MAX, 'ORDER_DEPOSIT_PERCENT_INVALID').optional(),
    /** Ngôn ngữ của link tra cứu gửi qua email / SMS */
    locale: z.enum(LOCALES).default('vi'),
  }).refine(hasOrderDestination, { message: 'ADDRESS_LINE_REQUIRED', path: ['shipping'] }),
})

export const lookupOrderSchema = z.object({
  body: z.object({
    orderCode: orderCodeSchema,
    /** SĐT hoặc email đã dùng khi đặt */
    contact: z.string().trim().min(3, 'ORDER_CONTACT_REQUIRED').max(254),
  }),
})

export const createAfterSalesTicketSchema = z.object({
  body: z
    .object({
      orderCode: orderCodeSchema,
      /** SĐT hoặc email đã dùng khi đặt để xác minh chủ đơn */
      contact: z.string().trim().min(3, 'ORDER_CONTACT_REQUIRED').max(254),
      itemIndex: z
        .number()
        .int('AFTER_SALES_ITEM_REQUIRED')
        .min(0, 'AFTER_SALES_ITEM_REQUIRED')
        .max(MAX_ORDER_LINES - 1, 'AFTER_SALES_ITEM_REQUIRED'),
      service: z.enum(AFTER_SALES_SERVICES),
      reason: z.string().trim().min(1, 'AFTER_SALES_REASON_REQUIRED').max(40, 'AFTER_SALES_REASON_REQUIRED'),
      description: z
        .string()
        .trim()
        .min(10, 'AFTER_SALES_DESCRIPTION_TOO_SHORT')
        .max(1000, 'AFTER_SALES_DESCRIPTION_TOO_LONG'),
      handover: z.enum(AFTER_SALES_HANDOVERS),
      photoCount: z.number().int().min(0).max(5).default(0),
    })
    .superRefine((data, ctx) => {
      if (!AFTER_SALES_REASONS[data.service].includes(data.reason)) {
        ctx.addIssue({
          code: 'custom',
          path: ['reason'],
          message: 'AFTER_SALES_REASON_REQUIRED',
        })
      }
    }),
})

export const trackOrderSchema = z.object({
  body: z.object({ token: accessTokenSchema }),
})

export const sendOrderOtpSchema = z.object({
  body: z.object({
    token: accessTokenSchema,
    /** EDIT: sửa số đo / địa chỉ · CLAIM: tạo tài khoản từ đơn */
    purpose: z.enum(['EDIT', 'CLAIM']),
  }),
})

export const verifyOrderEditSchema = z.object({
  body: z.object({ token: accessTokenSchema, code: verificationCodeSchema }),
})

const editGrantSchema = z.string().trim().min(20, 'ORDER_EDIT_SESSION_EXPIRED').max(200, 'ORDER_EDIT_SESSION_EXPIRED')

export const updateOrderAddressSchema = z.object({
  body: z.object({
    token: accessTokenSchema,
    editToken: editGrantSchema,
    shipping: shippingSchema,
  }),
})

export const updateOrderMeasurementsSchema = z.object({
  body: z.object({
    token: accessTokenSchema,
    editToken: editGrantSchema,
    itemId: z.string().uuid('ORDER_ITEM_NOT_FOUND'),
    measurements: measurementsSchema,
    customNote: z.string().trim().max(500).optional(),
  }),
})

export const listMyOrdersSchema = z.object({
  query: z.object({
    status: z.enum(CUSTOMER_ORDER_FILTERS).default('ALL'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  }),
})

export const myOrderParamsSchema = z.object({
  params: z.object({ orderCode: orderCodeSchema }),
})

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>['body']
export type OrderLineInput = PlaceOrderInput['items'][number]
export type ShippingInput = z.infer<typeof shippingSchema>
export type OrderMeasurementsInput = z.infer<typeof measurementsSchema>
export type LookupOrderInput = z.infer<typeof lookupOrderSchema>['body']
export type CreateAfterSalesTicketInput = z.infer<typeof createAfterSalesTicketSchema>['body']
export type UpdateOrderAddressInput = z.infer<typeof updateOrderAddressSchema>['body']
export type UpdateOrderMeasurementsInput = z.infer<typeof updateOrderMeasurementsSchema>['body']
export type ListMyOrdersQuery = z.infer<typeof listMyOrdersSchema>['query']

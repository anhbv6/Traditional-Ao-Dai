import { z } from 'zod'
import {
  CATALOG_DEFAULT_LIMIT,
  CATALOG_DEFAULT_PAGE,
  CATALOG_MAX_LIMIT,
  CATALOG_PRODUCT_GROUPS,
  CATALOG_PURCHASE_TYPES,
  CATALOG_SALE_MODES,
  CATALOG_SORT_OPTIONS,
  type CatalogProductGroup,
  type CatalogPurchaseType,
  type CatalogSaleMode,
  type CatalogSortOption,
} from '@repo/shared/catalog'

const MAX_FILTER_ITEMS = 20
const MAX_PRICE_VND = 1_000_000_000

/**
 * Chuẩn hóa tham số danh sách từ query string: chấp nhận cả `?a=x&a=y` lẫn `?a=x,y`,
 * cắt khoảng trắng, bỏ rỗng và khử trùng lặp.
 */
function normalizeListInput(raw: unknown): string[] | undefined {
  if (raw === undefined || raw === null) return undefined
  const chunks = Array.isArray(raw) ? raw : [raw]
  const items: string[] = []
  for (const chunk of chunks) {
    if (typeof chunk !== 'string') continue
    for (const part of chunk.split(',')) {
      const trimmed = part.trim()
      if (trimmed) items.push(trimmed)
    }
  }
  const unique = [...new Set(items)]
  return unique.length > 0 ? unique : undefined
}

const optionalStringList = (maxItemLen = 100) =>
  z.preprocess(
    normalizeListInput,
    z
      .array(z.string().min(1).max(maxItemLen))
      .max(MAX_FILTER_ITEMS, 'FILTER_ITEMS_TOO_MANY')
      .optional()
  )

function optionalEnumList<T extends string>(
  allowed: readonly T[],
  errorKey: string,
  normalize?: (value: string) => string
) {
  const allowedSet = new Set<string>(allowed)
  return z.preprocess(
    (raw) => {
      const list = normalizeListInput(raw)
      if (!list) return undefined
      return normalize ? [...new Set(list.map(normalize))] : list
    },
    z
      .array(z.string().refine((val): val is T => allowedSet.has(val), errorKey))
      .max(MAX_FILTER_ITEMS, 'FILTER_ITEMS_TOO_MANY')
      .optional()
  )
}

const optionalBoolean = z.preprocess((raw) => {
  if (raw === undefined || raw === null || raw === '') return undefined
  if (typeof raw === 'boolean') return raw
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase()
    if (normalized === '') return undefined
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false
  }
  return raw
}, z.boolean({ message: 'INVALID_BOOLEAN_PARAM' }).optional())

const optionalInt = (min: number, max: number, errorKey: string) =>
  z.preprocess((raw) => {
    if (raw === undefined || raw === null || raw === '') return undefined
    if (typeof raw === 'number') return raw
    if (typeof raw === 'string') {
      const trimmed = raw.trim()
      if (trimmed === '') return undefined
      if (!/^-?\d+$/.test(trimmed)) return Number.NaN
      return Number(trimmed)
    }
    return Number.NaN
  }, z.number({ message: errorKey }).int(errorKey).min(min, errorKey).max(max, errorKey).optional())

const optionalSort = z.preprocess((raw) => {
  if (raw === undefined || raw === null || raw === '') return undefined
  return typeof raw === 'string' ? raw.trim() : raw
}, z.enum(CATALOG_SORT_OPTIONS, { message: 'INVALID_SORT_OPTION' }).optional())

/**
 * @openapi
 * components:
 *   schemas:
 *     CatalogText:
 *       type: object
 *       required: [vi, en]
 *       properties:
 *         vi: { type: string, example: "Áo Dài Lụa Tơ Tằm" }
 *         en: { type: string, example: "Silk Ao Dai" }
 *     CatalogProductColor:
 *       type: object
 *       required: [name, hex, images]
 *       properties:
 *         code: { type: string, example: "DO-DO" }
 *         name: { type: string, example: "Đỏ đô" }
 *         nameEn: { type: string, example: "Burgundy" }
 *         hex: { type: string, example: "#8B1E3F" }
 *         family: { type: string, nullable: true, example: "RED" }
 *         images:
 *           type: array
 *           items: { type: string }
 *     CatalogProduct:
 *       type: object
 *       required:
 *         - slug
 *         - code
 *         - name
 *         - description
 *         - category
 *         - material
 *         - collectionSlugs
 *         - price
 *         - images
 *         - colors
 *         - sizes
 *         - saleMode
 *         - canTailor
 *         - available
 *         - soldCount
 *         - ratingCount
 *         - ratingAverage
 *         - featured
 *         - createdAt
 *       properties:
 *         slug: { type: string, example: "ad0001" }
 *         code: { type: string, example: "AD0001" }
 *         name: { $ref: '#/components/schemas/CatalogText' }
 *         description: { $ref: '#/components/schemas/CatalogText' }
 *         category:
 *           allOf:
 *             - $ref: '#/components/schemas/CatalogText'
 *             - type: object
 *               required: [slug]
 *               properties:
 *                 slug: { type: string, example: "ao-dai-truyen-thong" }
 *                 parentSlug: { type: string, nullable: true, example: "ao-dai" }
 *                 group: { type: string, enum: [AO_DAI, PANTS, ACCESSORY, FOOTWEAR, MATERIAL] }
 *         material:
 *           allOf:
 *             - $ref: '#/components/schemas/CatalogText'
 *             - type: object
 *               properties:
 *                 code: { type: string, nullable: true, example: "VL-000001" }
 *         collectionSlugs:
 *           type: array
 *           items: { type: string }
 *         price: { type: integer, description: "Giá thấp nhất còn hàng sau khuyến mãi (VND)", example: 2450000 }
 *         originalPrice: { type: integer, nullable: true, description: "Giá gốc trước khuyến mãi (VND)", example: 2900000 }
 *         discountPercent: { type: integer, nullable: true, description: "Phần trăm giảm giá", example: 16 }
 *         images:
 *           type: array
 *           items: { type: string }
 *         primaryColorCode: { type: string, nullable: true, example: "DO-DO" }
 *         colors:
 *           type: array
 *           items: { $ref: '#/components/schemas/CatalogProductColor' }
 *         sizes:
 *           type: array
 *           items: { type: string }
 *         saleMode: { type: string, enum: [SINGLE, SET, CUSTOM] }
 *         isCustomFit: { type: boolean }
 *         canTailor: { type: boolean, description: "Có thể đặt may theo số đo (phụ thuộc chất liệu còn dùng được)" }
 *         leadTimeDays: { type: integer, nullable: true, example: 7 }
 *         available: { type: boolean }
 *         totalStock: { type: integer, example: 18 }
 *         attributeCodes:
 *           type: array
 *           items: { type: string }
 *         soldCount: { type: integer, example: 42 }
 *         ratingCount: { type: integer, example: 12 }
 *         ratingAverage: { type: number, example: 4.8 }
 *         featured: { type: boolean }
 *         createdAt: { type: string, format: date-time }
 *     CatalogCollection:
 *       type: object
 *       required: [slug, name, description, image, featured]
 *       properties:
 *         slug: { type: string, example: "tet-2026" }
 *         name: { $ref: '#/components/schemas/CatalogText' }
 *         description: { $ref: '#/components/schemas/CatalogText' }
 *         image: { type: string, nullable: true }
 *         featured: { type: boolean }
 *         status: { type: string, enum: [ACTIVE, COMING_SOON] }
 *         season: { $ref: '#/components/schemas/CatalogText' }
 *         bannerImage: { type: string, nullable: true }
 *         coverImageMobile: { type: string, nullable: true }
 *         bannerImageMobile: { type: string, nullable: true }
 *         accentColor: { type: string, nullable: true, example: "#8B1E3F" }
 *         launchAt: { type: string, format: date-time, nullable: true }
 *         endAt: { type: string, format: date-time, nullable: true }
 *     CatalogSale:
 *       type: object
 *       required: [id, name, badge, description, endsAt, countdown]
 *       properties:
 *         id: { type: string, format: uuid }
 *         name: { $ref: '#/components/schemas/CatalogText' }
 *         badge: { $ref: '#/components/schemas/CatalogText' }
 *         description: { $ref: '#/components/schemas/CatalogText' }
 *         endsAt: { type: string, format: date-time }
 *         countdown: { type: boolean }
 *     CatalogFilters:
 *       type: object
 *       description: "Dữ liệu bộ lọc động sinh trực tiếp từ các sản phẩm đang công khai"
 *       properties:
 *         categories:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               slug: { type: string }
 *               group: { type: string, enum: [AO_DAI, PANTS, ACCESSORY, FOOTWEAR, MATERIAL] }
 *               name: { $ref: '#/components/schemas/CatalogText' }
 *               description: { $ref: '#/components/schemas/CatalogText' }
 *               image: { type: string, nullable: true }
 *               count: { type: integer }
 *               children:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     slug: { type: string }
 *                     name: { $ref: '#/components/schemas/CatalogText' }
 *                     description: { $ref: '#/components/schemas/CatalogText' }
 *                     image: { type: string, nullable: true }
 *                     count: { type: integer }
 *         collections:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               slug: { type: string }
 *               name: { $ref: '#/components/schemas/CatalogText' }
 *               count: { type: integer }
 *               featured: { type: boolean }
 *               status: { type: string, enum: [ACTIVE, COMING_SOON] }
 *         colors:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               code: { type: string }
 *               name: { $ref: '#/components/schemas/CatalogText' }
 *               hex: { type: string }
 *               family: { type: string, nullable: true }
 *               count: { type: integer }
 *         materials:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               code: { type: string }
 *               name: { $ref: '#/components/schemas/CatalogText' }
 *               count: { type: integer }
 *         sizes:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               value: { type: string }
 *               count: { type: integer }
 *         attributes:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               groupCode: { type: string }
 *               groupName: { $ref: '#/components/schemas/CatalogText' }
 *               icon: { type: string, nullable: true }
 *               allowMultiple: { type: boolean }
 *               applicableGroups:
 *                 type: array
 *                 items: { type: string, enum: [AO_DAI, PANTS, ACCESSORY, FOOTWEAR, MATERIAL] }
 *               values:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     code: { type: string }
 *                     name: { $ref: '#/components/schemas/CatalogText' }
 *                     imageUrl: { type: string, nullable: true }
 *                     count: { type: integer }
 *         purchaseTypes:
 *           type: object
 *           properties:
 *             ready: { type: integer }
 *             custom: { type: integer }
 *         saleModes:
 *           type: object
 *           properties:
 *             SINGLE: { type: integer }
 *             SET: { type: integer }
 *             CUSTOM: { type: integer }
 *         priceRange:
 *           type: object
 *           properties:
 *             min: { type: integer }
 *             max: { type: integer }
 *     CatalogPaginationMeta:
 *       type: object
 *       required: [page, limit, totalItems, totalPages, hasNextPage, hasPrevPage]
 *       properties:
 *         page: { type: integer, example: 1 }
 *         limit: { type: integer, example: 24 }
 *         totalItems: { type: integer, example: 48 }
 *         totalPages: { type: integer, example: 2 }
 *         hasNextPage: { type: boolean, example: true }
 *         hasPrevPage: { type: boolean, example: false }
 *     PublicCatalogResponse:
 *       allOf:
 *         - $ref: '#/components/schemas/ApiSuccess'
 *         - type: object
 *           properties:
 *             message: { type: string, example: "CATALOG_FOUND" }
 *             data:
 *               type: object
 *               required: [products, collections, sale]
 *               properties:
 *                 products:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/CatalogProduct' }
 *                 collections:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/CatalogCollection' }
 *                 sale:
 *                   nullable: true
 *                   allOf:
 *                     - $ref: '#/components/schemas/CatalogSale'
 *                 filters:
 *                   $ref: '#/components/schemas/CatalogFilters'
 *                 appliedFilters:
 *                   type: object
 *                   description: "Bản chuẩn hóa các bộ lọc đã áp dụng cho yêu cầu hiện tại"
 *             meta:
 *               $ref: '#/components/schemas/CatalogPaginationMeta'
 *     PublicProductFiltersResponse:
 *       allOf:
 *         - $ref: '#/components/schemas/ApiSuccess'
 *         - type: object
 *           properties:
 *             message: { type: string, example: "PRODUCT_FILTERS_FOUND" }
 *             data:
 *               allOf:
 *                 - $ref: '#/components/schemas/CatalogFilters'
 *                 - type: object
 *                   required: [totalProducts, sale]
 *                   properties:
 *                     totalProducts: { type: integer, description: "Tổng số sản phẩm khả dụng khớp phạm vi lọc", example: 48 }
 *                     sale:
 *                       nullable: true
 *                       allOf:
 *                         - $ref: '#/components/schemas/CatalogSale'
 */

export const listProductsQuerySchema = z.object({
  query: z
    .object({
      q: z.preprocess(
        (raw) => (typeof raw === 'string' ? raw.trim() || undefined : undefined),
        z.string().max(120, 'SEARCH_QUERY_TOO_LONG').optional()
      ),
      category: optionalStringList(100),
      group: optionalEnumList<CatalogProductGroup>(CATALOG_PRODUCT_GROUPS, 'INVALID_PRODUCT_GROUP', (v) =>
        v.toUpperCase()
      ),
      collection: optionalStringList(100),
      saleMode: optionalEnumList<CatalogSaleMode>(CATALOG_SALE_MODES, 'INVALID_SALE_MODE', (v) => v.toUpperCase()),
      purchaseType: optionalEnumList<CatalogPurchaseType>(
        CATALOG_PURCHASE_TYPES,
        'INVALID_PURCHASE_TYPE',
        (v) => v.toLowerCase()
      ),
      color: optionalStringList(80),
      material: optionalStringList(100),
      size: optionalStringList(40),
      attribute: optionalStringList(80),
      minPrice: optionalInt(0, MAX_PRICE_VND, 'PRODUCT_PRICE_INVALID'),
      maxPrice: optionalInt(0, MAX_PRICE_VND, 'PRODUCT_PRICE_INVALID'),
      onSale: optionalBoolean,
      /** Alias tương thích URL cũ `?sale=1` */
      sale: optionalBoolean,
      featured: optionalBoolean,
      inStock: optionalBoolean,
      sort: optionalSort,
      page: optionalInt(1, 10_000, 'INVALID_PAGE'),
      limit: optionalInt(1, CATALOG_MAX_LIMIT, 'INVALID_LIMIT'),
      includeFilters: optionalBoolean,
    })
    .superRefine((q, ctx) => {
      if (q.minPrice !== undefined && q.maxPrice !== undefined && q.minPrice > q.maxPrice) {
        ctx.addIssue({
          code: 'custom',
          path: ['minPrice'],
          message: 'PRICE_RANGE_INVALID',
        })
      }
    })
    .transform((q) => ({
      q: q.q,
      category: q.category ?? [],
      group: q.group ?? [],
      collection: q.collection ?? [],
      saleMode: q.saleMode ?? [],
      purchaseType: q.purchaseType ?? [],
      color: q.color ?? [],
      material: q.material ?? [],
      size: q.size ?? [],
      attribute: q.attribute ?? [],
      minPrice: q.minPrice,
      maxPrice: q.maxPrice,
      onSale: q.onSale ?? q.sale,
      featured: q.featured,
      inStock: q.inStock,
      sort: q.sort,
      page: q.page ?? CATALOG_DEFAULT_PAGE,
      limit: q.limit ?? CATALOG_DEFAULT_LIMIT,
      includeFilters: q.includeFilters ?? true,
    })),
})

export type ListProductsQuery = z.output<typeof listProductsQuerySchema>['query']
export type ListProductsInput = Partial<Omit<ListProductsQuery, 'sort'>> & { sort?: CatalogSortOption }

export const productFiltersQuerySchema = z.object({
  query: z
    .object({
      category: optionalStringList(100),
      group: optionalEnumList<CatalogProductGroup>(CATALOG_PRODUCT_GROUPS, 'INVALID_PRODUCT_GROUP', (v) =>
        v.toUpperCase()
      ),
      collection: optionalStringList(100),
      onSale: optionalBoolean,
      /** Alias tương thích URL cũ `?sale=1` */
      sale: optionalBoolean,
      inStock: optionalBoolean,
      includeEmpty: optionalBoolean,
    })
    .transform((q) => ({
      category: q.category ?? [],
      group: q.group ?? [],
      collection: q.collection ?? [],
      onSale: q.onSale ?? q.sale,
      inStock: q.inStock,
      includeEmpty: q.includeEmpty ?? false,
    })),
})

export type ProductFiltersQuery = z.output<typeof productFiltersQuerySchema>['query']
export type ProductFiltersInput = Partial<ProductFiltersQuery>

export const productSlugSchema = z.object({
  params: z.object({ slug: z.string().trim().min(1).max(200) }),
})

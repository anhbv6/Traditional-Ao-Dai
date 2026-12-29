import { prisma, type Prisma } from '@repo/db'
import { toVnd } from '@repo/shared'
import { BESPOKE_PRODUCT_SLUG } from '@repo/shared/bespoke'
import {
  CATALOG_DEFAULT_LIMIT,
  CATALOG_DEFAULT_PAGE,
  type CatalogAppliedFilters,
  type CatalogCollection,
  type CatalogFilterAttributeGroup,
  type CatalogFilterCategory,
  type CatalogFilterColor,
  type CatalogFilterMaterial,
  type CatalogFilters,
  type CatalogPaginationMeta,
  type CatalogProduct,
  type CatalogProductDetail,
  type CatalogProductGroup,
  type CatalogSortOption,
  type CatalogVariant,
  type PublicCatalog,
  type PublicProductFilters,
} from '@repo/shared/catalog'
import { AppError } from '../../core/http/AppError'
import { productMaterialsUsable, readUsableProductMaterials } from '../../core/utils/materialAvailability'
import {
  PUBLIC_PRODUCT_WHERE,
  readActiveSales,
  resolveCatalogPrice,
  type ActiveSale,
} from '../../core/utils/catalogPricing'
import { type ListProductsInput, type ListProductsQuery, type ProductFiltersInput } from './products.schema'

const publicWhere = { ...PUBLIC_PRODUCT_WHERE, slug: { not: BESPOKE_PRODUCT_SLUG } } satisfies Prisma.ProductWhereInput

const publicCollectionWhere = {
  deletedAt: null,
  status: { in: ['ACTIVE', 'COMING_SOON'] },
} satisfies Prisma.CollectionWhereInput

const isPublicCollection = (collection: { deletedAt: Date | null; status: string }) =>
  !collection.deletedAt && (collection.status === 'ACTIVE' || collection.status === 'COMING_SOON')

const catalogSelect = {
  id: true,
  slug: true,
  code: true,
  name: true,
  nameEn: true,
  description: true,
  descriptionEn: true,
  images: true,
  primaryColorId: true,
  colorImages: true,
  basePrice: true,
  saleMode: true,
  isCustomFit: true,
  leadTimeDays: true,
  isFeatured: true,
  soldCount: true,
  ratingCount: true,
  ratingSum: true,
  createdAt: true,
  category: {
    select: {
      id: true,
      parentId: true,
      name: true,
      nameEn: true,
      slug: true,
      group: true,
      position: true,
      defaultSizeChartId: true,
      parent: {
        select: {
          id: true,
          slug: true,
          name: true,
          nameEn: true,
          group: true,
          position: true,
        },
      },
    },
  },
  sizeChartId: true,
  materialId: true,
  setItems: true,
  material: {
    select: {
      id: true,
      code: true,
      name: true,
      nameEn: true,
      careNote: true,
      careNoteEn: true,
    },
  },
  variants: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      size: true,
      color: true,
      colorId: true,
      price: true,
      stock: true,
      colorValue: {
        select: {
          id: true,
          code: true,
          name: true,
          nameEn: true,
          hex: true,
          family: true,
          position: true,
        },
      },
    },
  },
  collections: {
    select: {
      collectionId: true,
      position: true,
      isHighlighted: true,
      collection: {
        select: {
          slug: true,
          name: true,
          nameEn: true,
          status: true,
          deletedAt: true,
          autoPushOosToBottom: true,
        },
      },
    },
  },
  attributes: {
    where: { attributeValue: { isActive: true, group: { isActive: true } } },
    orderBy: [{ attributeValue: { group: { position: 'asc' } } }, { attributeValue: { position: 'asc' } }],
    select: {
      attributeValue: {
        select: {
          id: true,
          code: true,
          name: true,
          nameEn: true,
          imageUrl: true,
          position: true,
          group: {
            select: {
              code: true,
              name: true,
              nameEn: true,
              icon: true,
              isSystem: true,
              showInFilter: true,
              allowMultiple: true,
              applicableGroups: true,
              position: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ProductSelect

type CatalogRow = Prisma.ProductGetPayload<{ select: typeof catalogSelect }>

const collectionSelect = {
  slug: true,
  name: true,
  nameEn: true,
  tagline: true,
  taglineEn: true,
  description: true,
  descriptionEn: true,
  season: true,
  seasonEn: true,
  coverImage: true,
  coverImageMobile: true,
  bannerImage: true,
  bannerImageMobile: true,
  accentColor: true,
  status: true,
  launchAt: true,
  endAt: true,
  showOnHomepage: true,
  autoPushOosToBottom: true,
} satisfies Prisma.CollectionSelect

type CollectionRow = Prisma.CollectionGetPayload<{ select: typeof collectionSelect }>

/** Thứ tự ưu tiên chuẩn khi hiển thị danh sách bộ lọc size */
const STANDARD_SIZE_RANK = new Map<string, number>([
  ['XXS', 0],
  ['XS', 1],
  ['S', 2],
  ['M', 3],
  ['L', 4],
  ['XL', 5],
  ['XXL', 6],
  ['2XL', 6],
  ['3XL', 7],
  ['4XL', 8],
  ['FREE_SIZE', 98],
  ['CUSTOM', 99],
])

const text = (vi: string | null, en: string | null) => ({ vi: vi || en || '', en: en || vi || '' })

/** Chuẩn hóa chuỗi tìm kiếm không dấu tiếng Việt để khớp chính xác cả gõ có dấu lẫn không dấu */
function normalizeSearchText(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function colorImages(raw: Prisma.JsonValue) {
  const groups = new Map<string, string[]>()
  if (!Array.isArray(raw)) return groups
  for (const entry of raw) {
    if (
      !entry ||
      typeof entry !== 'object' ||
      Array.isArray(entry) ||
      typeof entry.colorId !== 'string' ||
      !Array.isArray(entry.images)
    )
      continue
    groups.set(
      entry.colorId,
      entry.images.filter((url): url is string => typeof url === 'string')
    )
  }
  return groups
}

function productVariants(row: CatalogRow, sales: ActiveSale[], usableIds: ReadonlySet<string>): CatalogVariant[] {
  const canTailor = productMaterialsUsable(row, usableIds)
  const makeVariant = (size: string, color: string | null, base: number, available: boolean): CatalogVariant => {
    const { price } = resolveCatalogPrice(row, sales, base, 1, size === 'CUSTOM')
    return { size, color, price, originalPrice: price < base ? base : undefined, available }
  }
  const variants = row.variants
    .filter(({ size }) => row.saleMode !== 'CUSTOM' || size === 'CUSTOM')
    .map((variant) =>
      makeVariant(
        variant.size,
        variant.color,
        toVnd(variant.price ?? row.basePrice),
        variant.size === 'CUSTOM' ? canTailor : variant.stock > 0
      )
    )
  if (!variants.length && row.saleMode !== 'CUSTOM')
    variants.push(makeVariant('FREE_SIZE', null, toVnd(row.basePrice), true))
  if ((row.saleMode === 'CUSTOM' || row.isCustomFit) && !variants.some(({ size }) => size === 'CUSTOM')) {
    variants.push(makeVariant('CUSTOM', null, toVnd(row.basePrice), canTailor))
  }
  return variants
}

function toProduct(row: CatalogRow, variants: CatalogVariant[]): CatalogProduct {
  const byColor = colorImages(row.colorImages)
  const colorEntries = new Map<
    string,
    {
      isPrimary: boolean
      position: number
      data: CatalogProduct['colors'][number]
    }
  >()

  for (const { color, colorId, colorValue } of row.variants) {
    const key = colorId ?? (color ? `name:${color.toLowerCase()}` : null)
    const displayName = colorValue?.name || color
    if (!key || !displayName || colorEntries.has(key)) continue
    colorEntries.set(key, {
      isPrimary: Boolean(row.primaryColorId && colorId === row.primaryColorId),
      position: colorValue?.position ?? Number.MAX_SAFE_INTEGER,
      data: {
        code: colorValue?.code,
        name: displayName,
        nameEn: colorValue?.nameEn || displayName,
        hex: colorValue?.hex || '#A1A1AA',
        family: colorValue?.family ?? null,
        images: colorId ? (byColor.get(colorId) ?? []) : [],
      },
    })
  }

  // Đặt màu chủ đạo (primaryColorId) lên đầu, các màu còn lại theo thứ tự thuộc tính
  const sortedColors = [...colorEntries.values()]
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position)
    .map((entry) => entry.data)

  const primaryColorCode =
    row.primaryColorId
      ? (row.variants.find((v) => v.colorId === row.primaryColorId)?.colorValue?.code ?? null)
      : (sortedColors[0]?.code ?? null)

  const cheapest = variants.reduce<CatalogVariant | undefined>((best, variant) => {
    if (
      !best ||
      (variant.available && !best.available) ||
      (variant.available === best.available && variant.price < best.price)
    )
      return variant
    return best
  }, undefined)

  const price = cheapest?.price ?? toVnd(row.basePrice)
  const originalPrice = cheapest?.originalPrice
  const discountPercent =
    originalPrice && originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : undefined

  const totalStock =
    row.saleMode === 'CUSTOM'
      ? 0
      : row.variants.reduce((sum, v) => sum + (v.size === 'CUSTOM' ? 0 : Math.max(0, v.stock)), 0)

  const designAttributeCodes = [
    ...new Set(
      row.attributes
        .filter(({ attributeValue }) => !attributeValue.group.isSystem)
        .map(({ attributeValue }) => attributeValue.code)
    ),
  ]

  return {
    slug: row.slug,
    code: row.code,
    name: text(row.name, row.nameEn),
    description: text(row.description, row.descriptionEn),
    category: {
      ...text(row.category.name, row.category.nameEn),
      slug: row.category.slug,
      parentSlug: row.category.parent?.slug ?? null,
      group: row.category.group,
    },
    material: row.material
      ? { ...text(row.material.name, row.material.nameEn), code: row.material.code }
      : { ...text(null, null), code: null },
    collectionSlugs: row.collections
      .filter(({ collection }) => isPublicCollection(collection))
      .map(({ collection }) => collection.slug),
    price,
    originalPrice,
    discountPercent,
    images: row.images,
    primaryColorCode,
    colors: sortedColors,
    sizes: [...new Set(variants.map(({ size }) => size))],
    saleMode: row.saleMode,
    isCustomFit: row.isCustomFit,
    canTailor:
      (row.saleMode === 'CUSTOM' || row.isCustomFit) &&
      variants.some((variant) => variant.size === 'CUSTOM' && variant.available),
    leadTimeDays: row.leadTimeDays,
    available: variants.some(({ available }) => available),
    totalStock,
    attributeCodes: designAttributeCodes,
    soldCount: row.soldCount,
    ratingCount: row.ratingCount,
    ratingAverage: row.ratingCount ? Number((row.ratingSum / row.ratingCount).toFixed(2)) : 0,
    featured: row.isFeatured,
    createdAt: row.createdAt.toISOString(),
  }
}

interface IndexedCatalogEntry {
  row: CatalogRow
  product: CatalogProduct
  variants: CatalogVariant[]
  /** Slug danh mục của chính sản phẩm và danh mục cha (nếu có) để lọc phân cấp nhanh */
  categorySlugs: Set<string>
  /** Tập giá trị chuẩn hóa dùng để khớp màu theo mã / tên VI / tên EN / họ màu */
  colorTokens: Set<string>
  /** Tập giá trị chuẩn hóa dùng để khớp chất liệu theo mã / tên VI / tên EN */
  materialTokens: Set<string>
  /** Kích thước viết hoa để khớp lọc size không phân biệt hoa thường */
  sizeTokens: Set<string>
  /** Khóa ghép `GROUP_CODE:VALUE_CODE` (viết hoa) tránh trùng mã giá trị `AV-0001` giữa các nhóm đặc tính */
  attributeKeysUpper: Set<string>
  /** Mã thuộc tính đơn (viết hoa) — giữ tương thích ngược cho URL cũ không có prefix nhóm */
  attributeCodesUpper: Set<string>
  /** Thứ tự thủ công & nổi bật trong từng bộ sưu tập đang ACTIVE */
  collectionPlacement: Map<string, { position: number; isHighlighted: boolean }>
  /** Các vùng văn bản chuẩn hóa phục vụ tính điểm tìm kiếm (đồng bộ với /api/search) */
  searchFields: {
    code: string
    name: string
    category: string
    material: string
    collections: string
    colors: string
    attributes: string
    saleMode: string
    description: string
  }
}

function buildIndexedEntry(
  row: CatalogRow,
  sales: ActiveSale[],
  usableIds: ReadonlySet<string>
): IndexedCatalogEntry {
  const variants = productVariants(row, sales, usableIds)
  const product = toProduct(row, variants)

  const categorySlugs = new Set<string>([row.category.slug.toLowerCase()])
  if (row.category.parent?.slug) categorySlugs.add(row.category.parent.slug.toLowerCase())

  const colorTokens = new Set<string>()
  for (const color of product.colors) {
    if (color.code) colorTokens.add(normalizeSearchText(color.code))
    if (color.name) colorTokens.add(normalizeSearchText(color.name))
    if (color.nameEn) colorTokens.add(normalizeSearchText(color.nameEn))
    if (color.family) colorTokens.add(normalizeSearchText(color.family))
  }

  const materialTokens = new Set<string>()
  if (row.material) {
    materialTokens.add(normalizeSearchText(row.material.code))
    materialTokens.add(normalizeSearchText(row.material.name))
    if (row.material.nameEn) materialTokens.add(normalizeSearchText(row.material.nameEn))
  }

  const sizeTokens = new Set<string>(product.sizes.map((s) => s.trim().toUpperCase()))

  const attributeKeysUpper = new Set<string>()
  const attributeCodesUpper = new Set<string>()
  const attributeNames: string[] = []
  for (const { attributeValue } of row.attributes) {
    attributeNames.push(attributeValue.name)
    if (attributeValue.nameEn) attributeNames.push(attributeValue.nameEn)
    if (attributeValue.group.isSystem) continue
    const valueUpper = attributeValue.code.toUpperCase()
    const groupUpper = attributeValue.group.code.toUpperCase()
    attributeKeysUpper.add(`${groupUpper}:${valueUpper}`)
    attributeCodesUpper.add(valueUpper)
  }

  const collectionPlacement = new Map<string, { position: number; isHighlighted: boolean }>()
  const collectionNames: string[] = []
  for (const link of row.collections) {
    if (isPublicCollection(link.collection)) {
      collectionPlacement.set(link.collection.slug.toLowerCase(), {
        position: link.position,
        isHighlighted: link.isHighlighted,
      })
      collectionNames.push(link.collection.name, link.collection.slug)
      if (link.collection.nameEn) collectionNames.push(link.collection.nameEn)
    }
  }

  const saleKeywords =
    row.saleMode === 'CUSTOM' || row.isCustomFit
      ? 'may do theo so do custom tailor bespoke'
      : row.saleMode === 'SET'
        ? 'theo bo set nguyen bo co san'
        : 'co san hang san ready to wear'

  return {
    row,
    product,
    variants,
    categorySlugs,
    colorTokens,
    materialTokens,
    sizeTokens,
    attributeKeysUpper,
    attributeCodesUpper,
    collectionPlacement,
    searchFields: {
      code: normalizeSearchText(`${row.code} ${row.slug}`),
      name: normalizeSearchText(`${row.name} ${row.nameEn ?? ''}`),
      category: normalizeSearchText(
        `${row.category.name} ${row.category.nameEn ?? ''} ${row.category.parent?.name ?? ''} ${row.category.parent?.nameEn ?? ''}`
      ),
      material: normalizeSearchText(`${row.material?.code ?? ''} ${row.material?.name ?? ''} ${row.material?.nameEn ?? ''}`),
      collections: normalizeSearchText(collectionNames.join(' ')),
      colors: normalizeSearchText(
        row.variants.flatMap((v) => [v.color ?? '', v.colorValue?.name ?? '', v.colorValue?.nameEn ?? '']).join(' ')
      ),
      attributes: normalizeSearchText(attributeNames.join(' ')),
      saleMode: saleKeywords,
      description: normalizeSearchText(`${row.description ?? ''} ${row.descriptionEn ?? ''}`),
    },
  }
}

/**
 * Chấm điểm mức độ khớp từ khóa tìm kiếm (AND theo từng từ, ưu tiên tên/mã > danh mục/BST/chất liệu > mô tả).
 * Đồng bộ hoàn toàn trường so khớp với `GET /api/search`.
 */
function scoreSearchMatch(entry: IndexedCatalogEntry, rawQuery: string): number {
  const normalized = normalizeSearchText(rawQuery)
  if (!normalized) return 1
  const tokens = normalized.split(' ').filter(Boolean)
  if (tokens.length === 0) return 1

  const { code, name, category, material, collections, colors, attributes, saleMode, description } = entry.searchFields
  let score = 0

  if (code === normalized) score += 200
  else if (name.includes(normalized)) score += 120

  for (const token of tokens) {
    let tokenScore = 0
    if (code.includes(token)) tokenScore = Math.max(tokenScore, 60)
    if (name.includes(token)) tokenScore = Math.max(tokenScore, 50)
    if (category.includes(token)) tokenScore = Math.max(tokenScore, 30)
    if (collections.includes(token)) tokenScore = Math.max(tokenScore, 30)
    if (material.includes(token)) tokenScore = Math.max(tokenScore, 28)
    if (colors.includes(token)) tokenScore = Math.max(tokenScore, 22)
    if (attributes.includes(token)) tokenScore = Math.max(tokenScore, 20)
    if (saleMode.includes(token)) tokenScore = Math.max(tokenScore, 18)
    if (description.includes(token)) tokenScore = Math.max(tokenScore, 10)
    if (tokenScore === 0) return 0
    score += tokenScore
  }

  return score
}

/**
 * Gom các mã thuộc tính khách yêu cầu theo từng nhóm (`AttributeGroup`) để áp dụng đúng luật lọc:
 * cùng nhóm = OR (VD Cổ trụ HOẶC Cổ tròn), khác nhóm = AND (VD Cổ trụ VÀ Tay dài).
 * Hỗ trợ chuẩn khóa ghép `GROUP_CODE:VALUE_CODE` (không bao giờ trùng giữa các nhóm) và tương thích mã đơn cũ.
 */
function groupRequestedAttributes(
  requestedCodes: string[],
  entries: IndexedCatalogEntry[]
): Map<string, Set<string>> {
  const codeToGroup = new Map<string, string>()
  for (const entry of entries) {
    for (const { attributeValue } of entry.row.attributes) {
      if (!attributeValue.group.isSystem) {
        const key = attributeValue.code.toUpperCase()
        if (!codeToGroup.has(key)) {
          codeToGroup.set(key, attributeValue.group.code.toUpperCase())
        }
      }
    }
  }
  const grouped = new Map<string, Set<string>>()
  for (const rawCode of requestedCodes) {
    const upper = rawCode.trim().toUpperCase()
    if (!upper) continue
    const colonIdx = upper.indexOf(':')
    if (colonIdx > 0 && colonIdx < upper.length - 1) {
      const groupCode = upper.slice(0, colonIdx)
      const bucket = grouped.get(groupCode) ?? new Set<string>()
      bucket.add(upper)
      grouped.set(groupCode, bucket)
    } else {
      const groupCode = codeToGroup.get(upper) ?? `__UNKNOWN__:${upper}`
      const bucket = grouped.get(groupCode) ?? new Set<string>()
      bucket.add(upper)
      grouped.set(groupCode, bucket)
    }
  }
  return grouped
}

function matchesCatalogFilters(
  entry: IndexedCatalogEntry,
  query: ListProductsQuery,
  groupedAttributes: Map<string, Set<string>>
): boolean {
  const { product } = entry

  if (query.category.length > 0) {
    const ok = query.category.some((slug) => entry.categorySlugs.has(slug.toLowerCase()))
    if (!ok) return false
  }

  if (query.group.length > 0) {
    if (!product.category.group || !query.group.includes(product.category.group)) return false
  }

  if (query.collection.length > 0) {
    const ok = query.collection.some((slug) => entry.collectionPlacement.has(slug.toLowerCase()))
    if (!ok) return false
  }

  if (query.saleMode.length > 0 && !query.saleMode.includes(product.saleMode)) {
    return false
  }

  if (query.purchaseType.length > 0) {
    const ok = query.purchaseType.some((pt) =>
      pt === 'custom' ? product.canTailor : product.saleMode !== 'CUSTOM'
    )
    if (!ok) return false
  }

  if (query.color.length > 0) {
    const ok = query.color.some((needle) => {
      const norm = normalizeSearchText(needle)
      return norm ? entry.colorTokens.has(norm) : false
    })
    if (!ok) return false
  }

  if (query.material.length > 0) {
    const ok = query.material.some((needle) => {
      const norm = normalizeSearchText(needle)
      return norm ? entry.materialTokens.has(norm) : false
    })
    if (!ok) return false
  }

  if (query.size.length > 0) {
    const ok = query.size.some((s) => entry.sizeTokens.has(s.trim().toUpperCase()))
    if (!ok) return false
  }

  if (groupedAttributes.size > 0) {
    for (const tokensInGroup of groupedAttributes.values()) {
      const ok = [...tokensInGroup].some((token) =>
        token.includes(':') ? entry.attributeKeysUpper.has(token) : entry.attributeCodesUpper.has(token)
      )
      if (!ok) return false
    }
  }

  if (query.minPrice !== undefined && product.price < query.minPrice) return false
  if (query.maxPrice !== undefined && product.price > query.maxPrice) return false
  if (query.onSale !== undefined && Boolean(product.originalPrice) !== query.onSale) return false
  if (query.featured !== undefined && product.featured !== query.featured) return false
  if (query.inStock !== undefined && product.available !== query.inStock) return false

  return true
}

const activeCategorySelect = {
  id: true,
  slug: true,
  parentId: true,
  group: true,
  name: true,
  nameEn: true,
  description: true,
  descriptionEn: true,
  image: true,
  position: true,
} satisfies Prisma.CategorySelect

type ActiveCategoryRow = Prisma.CategoryGetPayload<{ select: typeof activeCategorySelect }>

/** Dựng cây danh mục cha -> con đầy đủ (có thể giữ cả danh mục chưa có SP khi includeEmpty = true) */
function buildCategoryTree(
  allActiveCategories: ActiveCategoryRow[],
  entries: IndexedCatalogEntry[],
  includeEmpty: boolean
): CatalogFilterCategory[] {
  const countsBySlug = new Map<string, number>()
  for (const { row } of entries) {
    countsBySlug.set(row.category.slug, (countsBySlug.get(row.category.slug) ?? 0) + 1)
  }

  const childrenByParentId = new Map<string, ActiveCategoryRow[]>()
  const roots: ActiveCategoryRow[] = []
  for (const cat of allActiveCategories) {
    if (cat.parentId === null) {
      roots.push(cat)
    } else {
      const list = childrenByParentId.get(cat.parentId) ?? []
      list.push(cat)
      childrenByParentId.set(cat.parentId, list)
    }
  }

  roots.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))

  const tree: CatalogFilterCategory[] = []
  for (const root of roots) {
    const rawChildren = (childrenByParentId.get(root.id) ?? []).sort(
      (a, b) => a.position - b.position || a.name.localeCompare(b.name)
    )
    const children = rawChildren
      .map((child) => ({
        slug: child.slug,
        name: text(child.name, child.nameEn),
        description: text(child.description, child.descriptionEn),
        image: child.image,
        count: countsBySlug.get(child.slug) ?? 0,
      }))
      .filter((child) => includeEmpty || child.count > 0)

    const directCount = countsBySlug.get(root.slug) ?? 0
    const totalCount = directCount + children.reduce((sum, child) => sum + child.count, 0)
    if (!includeEmpty && totalCount === 0) continue

    tree.push({
      slug: root.slug,
      group: root.group,
      name: text(root.name, root.nameEn),
      description: text(root.description, root.descriptionEn),
      image: root.image,
      count: totalCount,
      children,
    })
  }

  return tree
}

/** Dựng dữ liệu bộ lọc động (facets) từ tập sản phẩm công khai để FE không cần danh sách cứng */
function buildCatalogFilters(
  entries: IndexedCatalogEntry[],
  collections: CollectionRow[],
  options?: {
    allActiveCategories?: ActiveCategoryRow[]
    allEntriesForCategories?: IndexedCatalogEntry[]
    includeEmpty?: boolean
    scopedGroups?: CatalogProductGroup[]
  }
): CatalogFilters {
  const rootCategoryMap = new Map<
    string,
    {
      position: number
      slug: string
      group: CatalogFilterCategory['group']
      name: CatalogFilterCategory['name']
      directCount: number
      children: Map<string, { position: number; slug: string; name: CatalogFilterCategory['name']; count: number }>
    }
  >()

  const collectionCounts = new Map<string, number>()
  const colorMap = new Map<string, { position: number; data: CatalogFilterColor }>()
  const materialMap = new Map<string, CatalogFilterMaterial>()
  const sizeCounts = new Map<string, number>()
  const attrGroupMap = new Map<
    string,
    {
      position: number
      groupCode: string
      groupName: CatalogFilterAttributeGroup['groupName']
      icon: string | null
      allowMultiple: boolean
      applicableGroups: CatalogProductGroup[]
      values: Map<
        string,
        {
          position: number
          code: string
          name: CatalogFilterAttributeGroup['values'][number]['name']
          imageUrl: string | null
          count: number
        }
      >
    }
  >()

  const purchaseTypes = { ready: 0, custom: 0 }
  const saleModes = { SINGLE: 0, SET: 0, CUSTOM: 0 }
  let minPrice = Number.POSITIVE_INFINITY
  let maxPrice = 0

  for (const { row, product } of entries) {
    // 1. Cây danh mục cha -> con (khi không truyền danh sách danh mục đầy đủ từ DB)
    if (!options?.allActiveCategories) {
      const parent = row.category.parent
      const rootSlug = parent?.slug ?? row.category.slug
      let rootNode = rootCategoryMap.get(rootSlug)
      if (!rootNode) {
        rootNode = {
          position: parent?.position ?? row.category.position,
          slug: rootSlug,
          group: parent?.group ?? row.category.group,
          name: parent ? text(parent.name, parent.nameEn) : text(row.category.name, row.category.nameEn),
          directCount: 0,
          children: new Map(),
        }
        rootCategoryMap.set(rootSlug, rootNode)
      }
      if (parent) {
        const child = rootNode.children.get(row.category.slug)
        if (child) child.count += 1
        else {
          rootNode.children.set(row.category.slug, {
            position: row.category.position,
            slug: row.category.slug,
            name: text(row.category.name, row.category.nameEn),
            count: 1,
          })
        }
      } else {
        rootNode.directCount += 1
      }
    }

    // 2. Bộ sưu tập
    for (const slug of product.collectionSlugs) {
      collectionCounts.set(slug, (collectionCounts.get(slug) ?? 0) + 1)
    }

    // 3. Màu sắc (tính mỗi sản phẩm tối đa 1 lần cho mỗi màu)
    const seenColors = new Set<string>()
    for (const variant of row.variants) {
      const code = variant.colorValue?.code ?? (variant.color ? normalizeSearchText(variant.color) : null)
      const viName = variant.colorValue?.name || variant.color
      if (!code || !viName || seenColors.has(code)) continue
      seenColors.add(code)
      const existing = colorMap.get(code)
      if (existing) {
        existing.data.count += 1
      } else {
        colorMap.set(code, {
          position: variant.colorValue?.position ?? Number.MAX_SAFE_INTEGER,
          data: {
            code,
            name: text(viName, variant.colorValue?.nameEn ?? null),
            hex: variant.colorValue?.hex || '#A1A1AA',
            family: variant.colorValue?.family ?? null,
            count: 1,
          },
        })
      }
    }

    // 4. Chất liệu
    if (row.material) {
      const existing = materialMap.get(row.material.code)
      if (existing) existing.count += 1
      else {
        materialMap.set(row.material.code, {
          code: row.material.code,
          name: text(row.material.name, row.material.nameEn),
          count: 1,
        })
      }
    }

    // 5. Kích thước
    for (const size of product.sizes) {
      sizeCounts.set(size, (sizeCounts.get(size) ?? 0) + 1)
    }

    // 6. Nhóm đặc tính thiết kế có bật showInFilter
    const seenAttrs = new Set<string>()
    for (const { attributeValue } of row.attributes) {
      const group = attributeValue.group
      if (group.isSystem || !group.showInFilter) continue
      const attrKey = `${group.code}:${attributeValue.code}`
      if (seenAttrs.has(attrKey)) continue
      seenAttrs.add(attrKey)

      let groupEntry = attrGroupMap.get(group.code)
      if (!groupEntry) {
        groupEntry = {
          position: group.position,
          groupCode: group.code,
          groupName: text(group.name, group.nameEn),
          icon: group.icon,
          allowMultiple: group.allowMultiple,
          applicableGroups: group.applicableGroups,
          values: new Map(),
        }
        attrGroupMap.set(group.code, groupEntry)
      }
      const existingVal = groupEntry.values.get(attributeValue.code)
      if (existingVal) {
        existingVal.count += 1
      } else {
        groupEntry.values.set(attributeValue.code, {
          position: attributeValue.position,
          code: attributeValue.code,
          name: text(attributeValue.name, attributeValue.nameEn),
          imageUrl: attributeValue.imageUrl,
          count: 1,
        })
      }
    }

    // 7. Hình thức mua, hình thức bán & khoảng giá
    if (product.saleMode !== 'CUSTOM') purchaseTypes.ready += 1
    if (product.canTailor) purchaseTypes.custom += 1
    saleModes[product.saleMode] += 1
    if (product.price < minPrice) minPrice = product.price
    if (product.price > maxPrice) maxPrice = product.price
  }

  const categories: CatalogFilterCategory[] = options?.allActiveCategories
    ? buildCategoryTree(
        options.allActiveCategories,
        options.allEntriesForCategories ?? entries,
        Boolean(options.includeEmpty)
      )
    : [...rootCategoryMap.values()]
        .sort((a, b) => a.position - b.position || a.name.vi.localeCompare(b.name.vi))
        .map((root) => {
          const children = [...root.children.values()]
            .sort((a, b) => a.position - b.position || a.name.vi.localeCompare(b.name.vi))
            .map(({ slug, name, count }) => ({ slug, name, count }))
          const totalCount = root.directCount + children.reduce((sum, c) => sum + c.count, 0)
          return {
            slug: root.slug,
            group: root.group,
            name: root.name,
            count: totalCount,
            children,
          }
        })

  const filterCollections = collections
    .filter((c) => c.status === 'ACTIVE' || c.status === 'COMING_SOON')
    .map((c) => ({
      slug: c.slug,
      name: text(c.name, c.nameEn),
      count: collectionCounts.get(c.slug) ?? 0,
      featured: c.showOnHomepage,
      status: c.status as 'ACTIVE' | 'COMING_SOON',
    }))

  const colors = [...colorMap.values()]
    .sort((a, b) => a.position - b.position || b.data.count - a.data.count || a.data.name.vi.localeCompare(b.data.name.vi))
    .map((entry) => entry.data)

  const materials = [...materialMap.values()].sort(
    (a, b) => b.count - a.count || a.name.vi.localeCompare(b.name.vi)
  )

  const sizes = [...sizeCounts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => {
      const rankA = STANDARD_SIZE_RANK.get(a.value.toUpperCase()) ?? 50
      const rankB = STANDARD_SIZE_RANK.get(b.value.toUpperCase()) ?? 50
      if (rankA !== rankB) return rankA - rankB
      const numA = Number(a.value)
      const numB = Number(b.value)
      if (Number.isFinite(numA) && Number.isFinite(numB)) return numA - numB
      return a.value.localeCompare(b.value)
    })

  const scopedGroups = options?.scopedGroups
  const attributes: CatalogFilterAttributeGroup[] = [...attrGroupMap.values()]
    .filter((group) => {
      if (!scopedGroups || scopedGroups.length === 0 || group.applicableGroups.length === 0) return true
      return scopedGroups.some((g) => group.applicableGroups.includes(g))
    })
    .sort((a, b) => a.position - b.position || a.groupName.vi.localeCompare(b.groupName.vi))
    .map((group) => ({
      groupCode: group.groupCode,
      groupName: group.groupName,
      icon: group.icon,
      allowMultiple: group.allowMultiple,
      applicableGroups: group.applicableGroups,
      values: [...group.values.values()]
        .sort((a, b) => a.position - b.position || b.count - a.count || a.name.vi.localeCompare(b.name.vi))
        .map(({ code, name, imageUrl, count }) => ({ code, name, imageUrl, count })),
    }))

  return {
    categories,
    collections: filterCollections,
    colors,
    materials,
    sizes,
    attributes,
    purchaseTypes,
    saleModes,
    priceRange: {
      min: Number.isFinite(minPrice) ? minPrice : 0,
      max: maxPrice,
    },
  }
}

function toCollectionDto(item: CollectionRow): CatalogCollection {
  return {
    slug: item.slug,
    name: text(item.name, item.nameEn),
    description: text(item.tagline || item.description, item.taglineEn || item.descriptionEn),
    image: item.coverImage || item.bannerImage,
    featured: item.showOnHomepage,
    status: item.status === 'COMING_SOON' ? 'COMING_SOON' : 'ACTIVE',
    season: text(item.season, item.seasonEn),
    bannerImage: item.bannerImage,
    coverImageMobile: item.coverImageMobile,
    bannerImageMobile: item.bannerImageMobile,
    accentColor: item.accentColor,
    launchAt: item.launchAt?.toISOString() ?? null,
    endAt: item.endAt?.toISOString() ?? null,
  }
}

function normalizeListQuery(input?: ListProductsInput): ListProductsQuery {
  return {
    q: input?.q?.trim() || undefined,
    category: input?.category ?? [],
    group: input?.group ?? [],
    collection: input?.collection ?? [],
    saleMode: input?.saleMode ?? [],
    purchaseType: input?.purchaseType ?? [],
    color: input?.color ?? [],
    material: input?.material ?? [],
    size: input?.size ?? [],
    attribute: input?.attribute ?? [],
    minPrice: input?.minPrice,
    maxPrice: input?.maxPrice,
    onSale: input?.onSale,
    featured: input?.featured,
    inStock: input?.inStock,
    sort: input?.sort,
    page: input?.page ?? CATALOG_DEFAULT_PAGE,
    limit: input?.limit ?? CATALOG_DEFAULT_LIMIT,
    includeFilters: input?.includeFilters ?? true,
  }
}

export interface PublicCatalogResult {
  data: PublicCatalog
  meta: CatalogPaginationMeta
}

/**
 * Danh sách sản phẩm công khai đầy đủ nghiệp vụ:
 * - Tìm kiếm không dấu đa trường (mã, tên VI/EN, danh mục, chất liệu, màu, thuộc tính, mô tả) kèm chấm điểm liên quan
 * - Lọc phân cấp danh mục (chọn cha tự gồm con), nhóm hàng, bộ sưu tập, hình thức bán/mua, màu, chất liệu, size,
 *   thuộc tính thiết kế (OR trong cùng nhóm, AND giữa các nhóm), khoảng giá sau khuyến mãi, sale, nổi bật, tồn kho
 * - Sắp xếp theo ngữ cảnh (ưu tiên thứ tự bộ sưu tập + đẩy hết hàng xuống cuối khi lọc 1 bộ sưu tập, hoặc theo điểm tìm kiếm)
 * - Phân trang chuẩn kèm bộ lọc động (facets)
 */
export async function getPublicCatalog(rawQuery?: ListProductsInput): Promise<PublicCatalogResult> {
  const query = normalizeListQuery(rawQuery)
  const [rows, collections, sales] = await Promise.all([
    prisma.product.findMany({
      where: publicWhere,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: catalogSelect,
    }),
    prisma.collection.findMany({
      where: publicCollectionWhere,
      orderBy: [{ homepageOrder: 'asc' }, { createdAt: 'desc' }],
      select: collectionSelect,
    }),
    readActiveSales(new Date()),
  ])

  const usableIds = await readUsableProductMaterials(rows)
  const indexedEntries = rows.map((row) => buildIndexedEntry(row, sales, usableIds))
  const groupedAttributes = groupRequestedAttributes(query.attribute, indexedEntries)

  // Xác định ngữ cảnh bộ sưu tập đơn (áp dụng luật nổi bật + thứ tự thủ công + đẩy hàng hết xuống cuối)
  const singleCollectionSlug = query.collection.length === 1 ? query.collection[0].toLowerCase() : null
  const singleCollection = singleCollectionSlug
    ? collections.find((c) => c.slug.toLowerCase() === singleCollectionSlug) ?? null
    : null

  const effectiveSort: CatalogSortOption =
    query.sort ?? (query.q ? 'relevance' : singleCollection ? 'collection' : 'newest')

  // Lọc + tính điểm tìm kiếm
  const matched: { entry: IndexedCatalogEntry; score: number }[] = []
  for (const entry of indexedEntries) {
    const score = query.q ? scoreSearchMatch(entry, query.q) : 0
    if (query.q && score === 0) continue
    if (!matchesCatalogFilters(entry, query, groupedAttributes)) continue
    matched.push({ entry, score })
  }

  // Sắp xếp quyết định (deterministic) kèm tie-breaker theo createdAt + code để phân trang không bị nhảy dòng
  matched.sort((a, b) => {
    const pa = a.entry.product
    const pb = b.entry.product
    const tieBreak = () => pb.createdAt.localeCompare(pa.createdAt) || pa.code.localeCompare(pb.code)

    switch (effectiveSort) {
      case 'relevance':
        return b.score - a.score || Number(pb.featured) - Number(pa.featured) || pb.soldCount - pa.soldCount || tieBreak()
      case 'collection': {
        if (singleCollectionSlug) {
          if (singleCollection?.autoPushOosToBottom && pa.available !== pb.available) {
            return Number(pb.available) - Number(pa.available)
          }
          const placeA = a.entry.collectionPlacement.get(singleCollectionSlug)
          const placeB = b.entry.collectionPlacement.get(singleCollectionSlug)
          const highlightDiff = Number(Boolean(placeB?.isHighlighted)) - Number(Boolean(placeA?.isHighlighted))
          if (highlightDiff !== 0) return highlightDiff
          const posDiff = (placeA?.position ?? Number.MAX_SAFE_INTEGER) - (placeB?.position ?? Number.MAX_SAFE_INTEGER)
          if (posDiff !== 0) return posDiff
        }
        return tieBreak()
      }
      case 'bestSeller':
        return pb.soldCount - pa.soldCount || pb.ratingAverage - pa.ratingAverage || tieBreak()
      case 'priceAsc':
        return pa.price - pb.price || Number(pb.available) - Number(pa.available) || tieBreak()
      case 'priceDesc':
        return pb.price - pa.price || Number(pb.available) - Number(pa.available) || tieBreak()
      case 'rating':
        return pb.ratingAverage - pa.ratingAverage || pb.ratingCount - pa.ratingCount || pb.soldCount - pa.soldCount || tieBreak()
      case 'featured':
        return Number(pb.featured) - Number(pa.featured) || pb.soldCount - pa.soldCount || tieBreak()
      case 'newest':
      default:
        return tieBreak()
    }
  })

  const totalItems = matched.length
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit)
  const offset = (query.page - 1) * query.limit
  const pagedProducts = matched.slice(offset, offset + query.limit).map(({ entry }) => entry.product)

  const sale = sales[0]
  const appliedFilters: CatalogAppliedFilters = {
    q: query.q ?? null,
    category: query.category,
    group: query.group,
    collection: query.collection,
    saleMode: query.saleMode,
    purchaseType: query.purchaseType,
    color: query.color,
    material: query.material,
    size: query.size,
    attribute: query.attribute,
    minPrice: query.minPrice ?? null,
    maxPrice: query.maxPrice ?? null,
    onSale: query.onSale ?? null,
    featured: query.featured ?? null,
    inStock: query.inStock ?? null,
    sort: effectiveSort,
  }

  return {
    data: {
      products: pagedProducts,
      collections: collections.map(toCollectionDto),
      sale: sale
        ? {
            id: sale.id,
            name: text(sale.name, sale.nameEn),
            badge: text(sale.badge, sale.badgeEn),
            description: text(sale.description, sale.descriptionEn),
            endsAt: sale.endAt.toISOString(),
            countdown: sale.showCountdown,
          }
        : null,
      ...(query.includeFilters ? { filters: buildCatalogFilters(indexedEntries, collections) } : {}),
      appliedFilters,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
      hasNextPage: totalPages > 0 && query.page < totalPages,
      hasPrevPage: query.page > 1 && totalPages > 0,
    },
  }
}

/**
 * Lấy cây danh mục cha/con và toàn bộ dữ liệu bộ lọc động cho cửa hàng (sidebar lọc, mega-menu, thanh danh mục):
 * - Luôn trả đầy đủ cây danh mục công khai (kèm `description`, `image`, `count`; hỗ trợ `includeEmpty=true` cho menu).
 * - Các bộ lọc chi tiết (màu, chất liệu, size, thuộc tính thiết kế, khoảng giá, hình thức mua/bán) tự động thu hẹp theo
 *   ngữ cảnh `category`, `group`, `collection`, `onSale`, `inStock` khi được truyền.
 */
export async function getPublicProductFilters(rawQuery?: ProductFiltersInput): Promise<PublicProductFilters> {
  const categoryFilter = rawQuery?.category ?? []
  const groupFilter = rawQuery?.group ?? []
  const collectionFilter = rawQuery?.collection ?? []
  const onSaleFilter = rawQuery?.onSale
  const inStockFilter = rawQuery?.inStock
  const includeEmpty = rawQuery?.includeEmpty ?? false

  const [activeCategories, rows, collections, sales] = await Promise.all([
    prisma.category.findMany({
      where: {
        isActive: true,
        OR: [{ parentId: null }, { parent: { isActive: true } }],
      },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: activeCategorySelect,
    }),
    prisma.product.findMany({
      where: publicWhere,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: catalogSelect,
    }),
    prisma.collection.findMany({
      where: publicCollectionWhere,
      orderBy: [{ homepageOrder: 'asc' }, { createdAt: 'desc' }],
      select: collectionSelect,
    }),
    readActiveSales(new Date()),
  ])

  const usableIds = await readUsableProductMaterials(rows)
  const allEntries = rows.map((row) => buildIndexedEntry(row, sales, usableIds))

  // Thu hẹp tập sản phẩm dùng để tính facets chi tiết theo ngữ cảnh đang xem
  const scopedEntries = allEntries.filter((entry) => {
    const { product } = entry
    if (categoryFilter.length > 0 && !categoryFilter.some((slug) => entry.categorySlugs.has(slug.toLowerCase()))) {
      return false
    }
    if (groupFilter.length > 0 && (!product.category.group || !groupFilter.includes(product.category.group))) {
      return false
    }
    if (
      collectionFilter.length > 0 &&
      !collectionFilter.some((slug) => entry.collectionPlacement.has(slug.toLowerCase()))
    ) {
      return false
    }
    if (onSaleFilter !== undefined && Boolean(product.originalPrice) !== onSaleFilter) {
      return false
    }
    if (inStockFilter !== undefined && product.available !== inStockFilter) {
      return false
    }
    return true
  })

  // Suy ra danh sách ProductGroup đang lọc để chỉ giữ các nhóm AttributeGroup phù hợp (applicableGroups)
  const scopedGroups = new Set<CatalogProductGroup>(groupFilter)
  if (categoryFilter.length > 0) {
    const catSlugSet = new Set(categoryFilter.map((s) => s.toLowerCase()))
    for (const cat of activeCategories) {
      if (catSlugSet.has(cat.slug.toLowerCase())) scopedGroups.add(cat.group)
    }
  }

  const filters = buildCatalogFilters(scopedEntries, collections, {
    allActiveCategories: activeCategories,
    allEntriesForCategories: allEntries,
    includeEmpty,
    scopedGroups: scopedGroups.size > 0 ? [...scopedGroups] : undefined,
  })

  const sale = sales[0]

  return {
    ...filters,
    totalProducts: scopedEntries.length,
    sale: sale
      ? {
          id: sale.id,
          name: text(sale.name, sale.nameEn),
          badge: text(sale.badge, sale.badgeEn),
          description: text(sale.description, sale.descriptionEn),
          endsAt: sale.endAt.toISOString(),
          countdown: sale.showCountdown,
        }
      : null,
  }
}

function measurementRanges(
  raw: Prisma.JsonValue
): NonNullable<CatalogProductDetail['sizeGuide']>['rows'][number]['ranges'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(
    Object.entries(raw).flatMap(([key, value]) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return []
      return [
        [
          key,
          {
            min: typeof value.min === 'number' ? value.min : null,
            max: typeof value.max === 'number' ? value.max : null,
          },
        ],
      ]
    })
  )
}

/** Chi tiết sản phẩm, biến thể và đánh giá đã duyệt. */
export async function getPublicProduct(slug: string): Promise<CatalogProductDetail> {
  if (slug === BESPOKE_PRODUCT_SLUG) throw new AppError(404, 'PRODUCT_NOT_FOUND')
  const [row, sales] = await Promise.all([
    prisma.product.findFirst({
      where: { ...publicWhere, slug },
      select: catalogSelect,
    }),
    readActiveSales(new Date()),
  ])
  if (!row) throw new AppError(404, 'PRODUCT_NOT_FOUND')
  const sizeChartIds = [row.sizeChartId, row.category.defaultSizeChartId].filter((id) => id !== null)
  const [related, charts, reviews] = await Promise.all([
    prisma.product.findMany({
      where: { ...publicWhere, id: { not: row.id }, categoryId: row.category.id },
      take: 5,
      orderBy: { soldCount: 'desc' },
      select: catalogSelect,
    }),
    sizeChartIds.length > 0
      ? prisma.sizeChart.findMany({
          where: { id: { in: sizeChartIds }, isActive: true },
          select: {
            id: true,
            measurementGuide: true,
            measurementGuideEn: true,
            columns: { orderBy: { position: 'asc' }, select: { key: true } },
            rows: { orderBy: { position: 'asc' }, select: { sizeLabel: true, values: true } },
          },
        })
      : Promise.resolve([]),
    prisma.review.findMany({
      where: { productId: row.id, status: 'APPROVED', deletedAt: null },
      take: 30,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        rating: true,
        comment: true,
        title: true,
        variantLabel: true,
        isVerifiedPurchase: true,
        createdAt: true,
        user: { select: { name: true } },
        media: { where: { type: 'IMAGE' }, orderBy: { position: 'asc' }, select: { url: true } },
        replies: {
          where: { isShopReply: true, status: 'APPROVED', deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { content: true },
        },
      },
    }),
  ])
  const chart = sizeChartIds.flatMap((id) => charts.filter((item) => item.id === id))[0]
  const usableIds = await readUsableProductMaterials([row, ...related])
  const variants = productVariants(row, sales, usableIds)
  return {
    product: toProduct(row, variants),
    variants,
    attributes: row.attributes.map(({ attributeValue: value }) => ({
      id: value.id,
      label: text(value.group.name, value.group.nameEn),
      value: text(value.name, value.nameEn),
    })),
    setItems:
      row.saleMode === 'SET' && Array.isArray(row.setItems)
        ? row.setItems.flatMap((item) => {
            if (
              !item ||
              typeof item !== 'object' ||
              Array.isArray(item) ||
              typeof item.label !== 'string' ||
              typeof item.quantity !== 'number' ||
              !Number.isInteger(item.quantity) ||
              item.quantity < 1
            )
              return []
            return [
              {
                label: text(item.label, typeof item.labelEn === 'string' ? item.labelEn : null),
                quantity: item.quantity,
              },
            ]
          })
        : [],
    care: row.material ? text(row.material.careNote, row.material.careNoteEn) : text(null, null),
    guide: text(chart?.measurementGuide ?? null, chart?.measurementGuideEn ?? null),
    sizeGuide: chart
      ? {
          columns: chart.columns.map(({ key }) => key),
          rows: chart.rows.map((size) => ({ size: size.sizeLabel, ranges: measurementRanges(size.values) })),
        }
      : null,
    related: related.map((item) => toProduct(item, productVariants(item, sales, usableIds))),
    reviews: reviews.map((review) => ({
      id: review.id,
      author: review.user.name,
      rating: review.rating,
      title: review.title,
      content: review.comment,
      variant: review.variantLabel,
      verified: review.isVerifiedPurchase,
      date: review.createdAt.toISOString(),
      images: review.media.map(({ url }) => url),
      shopReply: review.replies[0]?.content ?? null,
    })),
  }
}

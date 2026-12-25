import { prisma, type Prisma } from '@repo/db'
import { toVnd } from '@repo/shared'
import { BESPOKE_PRODUCT_SLUG } from '@repo/shared/bespoke'
import {
  type CatalogProduct,
  type CatalogProductDetail,
  type CatalogVariant,
  type PublicCatalog,
} from '@repo/shared/catalog'
import { AppError } from '../../core/http/AppError'
import { productMaterialsUsable, readUsableProductMaterials } from '../../core/utils/materialAvailability'
import {
  PUBLIC_PRODUCT_WHERE,
  readActiveSales,
  resolveCatalogPrice,
  type ActiveSale,
} from '../../core/utils/catalogPricing'

const publicWhere = { ...PUBLIC_PRODUCT_WHERE, slug: { not: BESPOKE_PRODUCT_SLUG } } satisfies Prisma.ProductWhereInput
const publicCollectionWhere = {
  deletedAt: null,
  status: { in: ['ACTIVE', 'COMING_SOON'] },
} satisfies Prisma.CollectionWhereInput
const catalogSelect = {
  id: true,
  slug: true,
  code: true,
  name: true,
  nameEn: true,
  description: true,
  descriptionEn: true,
  images: true,
  colorImages: true,
  basePrice: true,
  saleMode: true,
  isCustomFit: true,
  isFeatured: true,
  soldCount: true,
  ratingCount: true,
  ratingSum: true,
  createdAt: true,
  category: { select: { id: true, parentId: true, name: true, nameEn: true, slug: true, defaultSizeChartId: true } },
  sizeChartId: true,
  materialId: true,
  setItems: true,
  material: { select: { name: true, nameEn: true, careNote: true, careNoteEn: true } },
  variants: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      size: true,
      color: true,
      colorId: true,
      price: true,
      stock: true,
      colorValue: { select: { hex: true } },
    },
  },
  collections: {
    select: { collectionId: true, collection: { select: { slug: true, status: true, deletedAt: true } } },
  },
} satisfies Prisma.ProductSelect
type CatalogRow = Prisma.ProductGetPayload<{ select: typeof catalogSelect }>

const text = (vi: string | null, en: string | null) => ({ vi: vi || en || '', en: en || vi || '' })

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
  const colors = new Map<string, CatalogProduct['colors'][number]>()
  for (const { color, colorId, colorValue } of row.variants) {
    if (color && !colors.has(color))
      colors.set(color, {
        name: color,
        hex: colorValue?.hex || '#A1A1AA',
        images: colorId ? (byColor.get(colorId) ?? []) : [],
      })
  }
  const cheapest = variants.reduce<CatalogVariant | undefined>((best, variant) => {
    if (
      !best ||
      (variant.available && !best.available) ||
      (variant.available === best.available && variant.price < best.price)
    )
      return variant
    return best
  }, undefined)
  return {
    slug: row.slug,
    code: row.code,
    name: text(row.name, row.nameEn),
    description: text(row.description, row.descriptionEn),
    category: { ...text(row.category.name, row.category.nameEn), slug: row.category.slug },
    material: row.material ? text(row.material.name, row.material.nameEn) : text(null, null),
    collectionSlugs: row.collections
      .filter(({ collection }) => !collection.deletedAt && collection.status === 'ACTIVE')
      .map(({ collection }) => collection.slug),
    price: cheapest?.price ?? toVnd(row.basePrice),
    originalPrice: cheapest?.originalPrice,
    images: row.images,
    colors: [...colors.values()],
    sizes: [...new Set(variants.map(({ size }) => size))],
    saleMode: row.saleMode,
    canTailor: (row.saleMode === 'CUSTOM' || row.isCustomFit) && variants.some((variant) => variant.size === 'CUSTOM' && variant.available),
    available: variants.some(({ available }) => available),
    soldCount: row.soldCount,
    ratingCount: row.ratingCount,
    ratingAverage: row.ratingCount ? row.ratingSum / row.ratingCount : 0,
    featured: row.isFeatured,
    createdAt: row.createdAt.toISOString(),
  }
}

/** Danh sách để duyệt, lọc và tìm kiếm sản phẩm công khai. */
export async function getPublicCatalog(): Promise<PublicCatalog> {
  const [rows, collections, sales] = await Promise.all([
    prisma.product.findMany({
      where: publicWhere,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: catalogSelect,
    }),
    prisma.collection.findMany({
      where: publicCollectionWhere,
      orderBy: [{ homepageOrder: 'asc' }, { createdAt: 'desc' }],
      select: {
        slug: true,
        name: true,
        nameEn: true,
        tagline: true,
        taglineEn: true,
        description: true,
        descriptionEn: true,
        coverImage: true,
        bannerImage: true,
        showOnHomepage: true,
      },
    }),
    readActiveSales(new Date()),
  ])
  const sale = sales[0]
  const usableIds = await readUsableProductMaterials(rows)
  return {
    products: rows.map((row) => toProduct(row, productVariants(row, sales, usableIds))),
    collections: collections.map((item) => ({
      slug: item.slug,
      name: text(item.name, item.nameEn),
      description: text(item.tagline || item.description, item.taglineEn || item.descriptionEn),
      image: item.coverImage || item.bannerImage,
      featured: item.showOnHomepage,
    })),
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
      select: {
        ...catalogSelect,
        attributes: {
          where: { attributeValue: { isActive: true, group: { isActive: true } } },
          orderBy: [{ attributeValue: { group: { position: 'asc' } } }, { attributeValue: { position: 'asc' } }],
          select: {
            attributeValue: {
              select: { id: true, name: true, nameEn: true, group: { select: { name: true, nameEn: true } } },
            },
          },
        },
      },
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
    prisma.sizeChart.findMany({
      where: { id: { in: sizeChartIds }, isActive: true },
      select: {
        id: true,
        measurementGuide: true,
        measurementGuideEn: true,
        columns: { orderBy: { position: 'asc' }, select: { key: true } },
        rows: { orderBy: { position: 'asc' }, select: { sizeLabel: true, values: true } },
      },
    }),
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

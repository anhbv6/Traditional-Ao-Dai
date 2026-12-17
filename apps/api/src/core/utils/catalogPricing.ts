import { prisma, type Prisma } from '@repo/db'
import { toVnd } from '@repo/shared'
import { computeSalePrice } from '@repo/shared/promotions'

/** Lọc sản phẩm theo trạng thái của chính nó và loại sản phẩm đang sở hữu. */
export const PUBLIC_PRODUCT_WHERE = {
  isActive: true,
  category: { isActive: true, OR: [{ parentId: null }, { parent: { isActive: true } }] },
} satisfies Prisma.ProductWhereInput

export function readActiveSales(now: Date) {
  return prisma.saleEvent.findMany({
    where: { status: 'PUBLISHED', endedEarlyAt: null, startAt: { lte: now }, endAt: { gt: now } },
    orderBy: [{ featuredOnHome: 'desc' }, { endAt: 'asc' }, { id: 'asc' }],
    include: { productRules: true },
  })
}

export type ActiveSale = Awaited<ReturnType<typeof readActiveSales>>[number]

/** Giá trên storefront và báo giá đơn dùng cùng điều kiện về phạm vi, số lượng và suất sale. */
export function resolveCatalogPrice(
  product: { id: string; category: { id: string; parentId: string | null }; collections: { collectionId: string }[] },
  sales: ActiveSale[],
  basePrice: number,
  quantity: number,
  tailored: boolean
) {
  let price = basePrice
  let saleId: string | null = null
  let quota: number | null = null
  let stacksWithVoucher = true
  for (const sale of sales) {
    if ((sale.excludeCustom && tailored) || (sale.perCustomerLimit !== null && quantity > sale.perCustomerLimit))
      continue
    if (sale.excludedProductIds.includes(product.id)) continue
    const inScope =
      sale.scope === 'ALL' ||
      (sale.scope === 'PRODUCTS' && sale.scopeIds.includes(product.id)) ||
      (sale.scope === 'CATEGORIES' &&
        sale.scopeIds.some((id) => id === product.category.id || id === product.category.parentId)) ||
      (sale.scope === 'COLLECTIONS' &&
        product.collections.some(({ collectionId }) => sale.scopeIds.includes(collectionId)))
    if (!inScope) continue
    const rule = sale.productRules.find((item) => item.productId === product.id)
    if (rule && rule.quota !== null && rule.quota - rule.sold < quantity) continue
    const candidate = computeSalePrice(
      basePrice,
      { discountType: sale.discountType, value: toVnd(sale.value) },
      rule?.overridePrice != null ? toVnd(rule.overridePrice) : null
    )
    if (candidate >= price) continue
    price = candidate
    saleId = sale.id
    quota = rule?.quota ?? null
    stacksWithVoucher = sale.stackWithCoupon
  }
  return { price, saleId, quota, stacksWithVoucher }
}

import { prisma } from "../../../core/server/db.server";
import { type AdminSkuProduct, type AdminSkuStockData } from "../types/inventory.types";
import { type Prisma } from "@repo/db";

/** SKU may đo không giữ tồn (may theo đơn) nên không hiện ở màn tồn kho */
const CUSTOM_SIZE = "CUSTOM";

/** Lượng đã giữ nhưng chưa xuất khỏi kho (stock trên SKU là lượng còn bán được). */
export async function getReservedSkuQuantities(db: Pick<Prisma.TransactionClient, "orderItem">, variantIds?: string[]) {
  const rows = await db.orderItem.groupBy({
    by: ["variantId"],
    where: { variantId: variantIds ? { in: variantIds } : { not: null }, isCustomFit: false, order: { stockReserved: true, orderStatus: { in: ["PENDING", "CONFIRMED", "IN_PRODUCTION", "READY_TO_SHIP"] } } },
    _sum: { quantity: true },
  });
  return new Map(rows.flatMap((row) => row.variantId ? [[row.variantId, row._sum.quantity ?? 0] as const] : []));
}

/**
 * Tồn kho SKU gom theo sản phẩm (bỏ SKU may đo) + thứ tự size theo thuộc tính SIZE.
 */
export async function getAdminSkuStockQuery(): Promise<AdminSkuStockData> {
  const [products, sizeValues, reserved] = await Promise.all([
    prisma.product.findMany({
      where: { variants: { some: { size: { not: CUSTOM_SIZE } } } },
      select: {
        id: true,
        code: true,
        name: true,
        nameEn: true,
        images: true,
        isActive: true,
        category: { select: { name: true, nameEn: true, group: true } },
        variants: {
          where: { size: { not: CUSTOM_SIZE } },
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
            colorId: true,
            stock: true,
            updatedAt: true,
            colorValue: { select: { name: true, hex: true, position: true } },
          },
        },
      },
      orderBy: { code: "asc" },
    }),
    prisma.attributeValue.findMany({
      where: { group: { code: "SIZE" } },
      select: { code: true, name: true },
      orderBy: { position: "asc" },
    }),
    getReservedSkuQuantities(prisma),
  ]);

  // Ký hiệu size của SKU có thể là mã hoặc tên giá trị — đưa cả hai vào thứ tự
  const sizeOrder = [...new Set(sizeValues.flatMap((value) => [value.name, value.code]))];

  const items: AdminSkuProduct[] = products.map((product) => ({
    id: product.id,
    code: product.code,
    name: product.name,
    nameEn: product.nameEn,
    image: product.images[0] ?? null,
    categoryName: product.category.name,
    categoryNameEn: product.category.nameEn,
    group: product.category.group,
    isActive: product.isActive,
    variants: product.variants
      .sort((a, b) => (a.colorValue?.position ?? 0) - (b.colorValue?.position ?? 0) || a.sku.localeCompare(b.sku))
      .map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        colorId: variant.colorId,
        colorName: variant.colorValue?.name ?? variant.color,
        hex: variant.colorValue?.hex ?? null,
        stock: variant.stock,
        reservedStock: reserved.get(variant.id) ?? 0,
        updatedAt: variant.updatedAt.toISOString(),
      })),
  }));

  return { products: items, sizeOrder, now: new Date().toISOString() };
}

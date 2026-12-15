import { toVnd } from "@repo/shared";
import { type Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import {
  type AdminSaleEvent,
  type SaleActivity,
  type SaleActivityKind,
  type SaleCatalog,
  type SaleEventEditorData,
  type SaleEventsBoardData,
  type SaleProductRule,
  type SaleStats,
} from "../types/saleEvents.types";
import { DAY_MS, SHOP_TIME_ZONE } from "../utils/saleRules";

const saleEventSelect = {
  id: true,
  name: true,
  nameEn: true,
  badge: true,
  badgeEn: true,
  description: true,
  descriptionEn: true,
  status: true,
  startAt: true,
  endAt: true,
  endedEarlyAt: true,
  discountType: true,
  value: true,
  scope: true,
  scopeIds: true,
  excludeCustom: true,
  excludedProductIds: true,
  perCustomerLimit: true,
  stackWithCoupon: true,
  showCountdown: true,
  featuredOnHome: true,
  updatedAt: true,
  createdBy: { select: { name: true, email: true } },
  productRules: {
    select: {
      productId: true,
      overridePrice: true,
      quota: true,
      sold: true,
    },
  },
} satisfies Prisma.SaleEventSelect;

type SaleEventRow = Prisma.SaleEventGetPayload<{ select: typeof saleEventSelect }>;

const AUDIT_TO_ACTIVITY: Record<string, SaleActivityKind> = {
  SALE_EVENT_CREATED: "CREATED",
  SALE_EVENT_UPDATED: "UPDATED",
  SALE_EVENT_PUBLISHED: "PUBLISHED",
  SALE_EVENT_PAUSED: "PAUSED",
  SALE_EVENT_RESUMED: "RESUMED",
  SALE_EVENT_ENDED_EARLY: "ENDED_EARLY",
};

const toShopDayKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

/** Đọc danh mục thật (sản phẩm + tồn kho may sẵn, bộ sưu tập, loại sản phẩm) từ Prisma */
async function getSaleCatalog(): Promise<SaleCatalog> {
  const [products, collections, categories] = await Promise.all([
    prisma.product.findMany({
      orderBy: [{ isActive: "desc" }, { code: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        saleMode: true,
        basePrice: true,
        images: true,
        isActive: true,
        categoryId: true,
        category: { select: { name: true, group: true } },
        collections: { select: { collectionId: true } },
        variants: { select: { size: true, stock: true } },
      },
    }),
    prisma.collection.findMany({
      where: { deletedAt: null },
      orderBy: [{ createdAt: "desc" }],
      select: { id: true, name: true },
    }),
    prisma.category.findMany({
      where: { parentId: { not: null }, isActive: true },
      orderBy: [{ group: "asc" }, { position: "asc" }],
      select: { id: true, name: true, group: true },
    }),
  ]);

  return {
    products: products.map((product) => {
      const readyVariants = product.variants.filter((variant) => variant.size !== "CUSTOM");
      const stock = product.saleMode === "CUSTOM" ? null : readyVariants.reduce((sum, variant) => sum + variant.stock, 0);
      return {
        id: product.id,
        code: product.code,
        name: product.name,
        group: product.category.group,
        categoryId: product.categoryId,
        categoryName: product.category.name,
        collectionIds: product.collections.map((item) => item.collectionId),
        saleMode: product.saleMode,
        basePrice: toVnd(product.basePrice),
        image: product.images[0] ?? null,
        stock,
        isActive: product.isActive,
      };
    }),
    collections: collections.map((collection) => ({ id: collection.id, name: collection.name })),
    categories: categories.map((category) => ({ id: category.id, name: category.name, group: category.group })),
  };
}

/** Tổng hợp kết quả bán thật từ OrderItem cho danh sách chương trình sale */
async function getSaleStatsMap(saleEventIds: string[]): Promise<Map<string, SaleStats>> {
  const map = new Map<string, SaleStats>();
  if (saleEventIds.length === 0) return map;

  const items = await prisma.orderItem.findMany({
    where: {
      saleEventId: { in: saleEventIds },
      order: { orderStatus: { notIn: ["CANCELLED", "REFUNDED"] } },
    },
    select: {
      saleEventId: true,
      orderId: true,
      productId: true,
      quantity: true,
      originalUnitPrice: true,
      unitPrice: true,
      totalPrice: true,
      createdAt: true,
    },
  });

  const grouped = new Map<string, typeof items>();
  for (const item of items) {
    if (!item.saleEventId) continue;
    const list = grouped.get(item.saleEventId);
    if (list) list.push(item);
    else grouped.set(item.saleEventId, [item]);
  }

  for (const [eventId, rows] of grouped.entries()) {
    const orderIds = new Set<string>();
    const byProduct = new Map<string, { units: number; revenue: number }>();
    const byDay = new Map<string, number>();
    let units = 0;
    let revenue = 0;
    let discountGiven = 0;

    for (const row of rows) {
      orderIds.add(row.orderId);
      const lineRevenue = toVnd(row.totalPrice);
      const unitSale = toVnd(row.unitPrice);
      const unitOriginal = row.originalUnitPrice ? toVnd(row.originalUnitPrice) : unitSale;
      units += row.quantity;
      revenue += lineRevenue;
      discountGiven += Math.max(0, unitOriginal - unitSale) * row.quantity;

      const prevProd = byProduct.get(row.productId) ?? { units: 0, revenue: 0 };
      byProduct.set(row.productId, { units: prevProd.units + row.quantity, revenue: prevProd.revenue + lineRevenue });

      const dayKey = toShopDayKey(row.createdAt);
      byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + lineRevenue);
    }

    const sortedDays = [...byDay.keys()].sort();
    const dailyRevenue = sortedDays.map((day) => byDay.get(day) ?? 0);
    const topProducts = [...byProduct.entries()]
      .map(([productId, value]) => ({ productId, ...value }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    map.set(eventId, {
      orders: orderIds.size,
      units,
      revenue,
      discountGiven,
      dailyRevenue,
      topProducts,
    });
  }

  return map;
}

/** Đọc nhật ký thao tác thật của chương trình sale từ AuditLog */
async function getSaleActivity(saleEventId: string): Promise<SaleActivity[]> {
  const logs = await prisma.auditLog.findMany({
    where: { targetType: "SALE_EVENT", targetId: saleEventId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      action: true,
      createdAt: true,
      actor: { select: { name: true, email: true } },
    },
  });

  return logs.map((log) => ({
    id: log.id,
    kind: AUDIT_TO_ACTIVITY[log.action] ?? "UPDATED",
    at: log.createdAt.toISOString(),
    actor: log.actor?.name || log.actor?.email || "Admin",
    note: null,
  }));
}

export function toAdminSaleEvent(row: SaleEventRow, stats: SaleStats | null, activity: SaleActivity[] = []): AdminSaleEvent {
  const productRules: Record<string, SaleProductRule> = {};
  for (const rule of row.productRules) {
    productRules[rule.productId] = {
      overridePrice: rule.overridePrice === null ? null : toVnd(rule.overridePrice),
      quota: rule.quota,
      sold: rule.sold,
    };
  }

  return {
    id: row.id,
    name: row.name,
    nameEn: row.nameEn,
    badge: row.badge,
    badgeEn: row.badgeEn,
    description: row.description,
    descriptionEn: row.descriptionEn,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    status: row.status,
    endedEarlyAt: row.endedEarlyAt ? row.endedEarlyAt.toISOString() : null,
    discountType: row.discountType,
    value: row.discountType === "PERCENTAGE" ? Number(row.value) : toVnd(row.value),
    scope: row.scope,
    scopeIds: row.scopeIds,
    excludeCustom: row.excludeCustom,
    excludedProductIds: row.excludedProductIds,
    productRules,
    perCustomerLimit: row.perCustomerLimit,
    stackWithCoupon: row.stackWithCoupon,
    showCountdown: row.showCountdown,
    featuredOnHome: row.featuredOnHome,
    stats,
    activity,
    createdBy: row.createdBy?.name || row.createdBy?.email || "Admin",
    updatedAt: row.updatedAt.toISOString(),
  };
}

export { saleEventSelect };

/** Toàn bộ chương trình sale + danh mục thật cho màn danh sách */
export async function getAdminSaleEventsBoardQuery(): Promise<SaleEventsBoardData> {
  const [catalog, rows] = await Promise.all([
    getSaleCatalog(),
    prisma.saleEvent.findMany({ select: saleEventSelect, orderBy: { startAt: "desc" } }),
  ]);
  const statsMap = await getSaleStatsMap(rows.map((row) => row.id));
  const events = rows.map((row) => toAdminSaleEvent(row, statsMap.get(row.id) ?? null));
  return { ...catalog, events, now: new Date().toISOString() };
}

/** Chương trình sale để soạn / xem chi tiết (hỗ trợ `?from=<id>` để nhân bản) */
export async function getSaleEventEditorQuery(
  saleEventId: string | null,
  fromId: string | null = null
): Promise<SaleEventEditorData | null> {
  const now = new Date().toISOString();
  const [catalog, rows, activity] = await Promise.all([
    getSaleCatalog(),
    prisma.saleEvent.findMany({ select: saleEventSelect, orderBy: { startAt: "desc" } }),
    saleEventId ? getSaleActivity(saleEventId) : Promise.resolve<SaleActivity[]>([]),
  ]);

  const statsMap = await getSaleStatsMap(saleEventId ? [saleEventId] : []);
  const events = rows.map((row) =>
    toAdminSaleEvent(row, statsMap.get(row.id) ?? null, row.id === saleEventId ? activity : [])
  );

  if (saleEventId) {
    const event = events.find((item) => item.id === saleEventId);
    if (!event) return null;
    return {
      ...catalog,
      event,
      template: null,
      others: events.filter((item) => item.id !== saleEventId),
      now,
    };
  }

  let template: AdminSaleEvent | null = null;
  if (fromId) {
    const source = events.find((item) => item.id === fromId);
    if (source) {
      const startMs = Date.now() + DAY_MS;
      template = {
        ...source,
        id: "",
        name: `${source.name} (bản sao)`,
        nameEn: source.nameEn ? `${source.nameEn} (copy)` : null,
        status: "DRAFT",
        endedEarlyAt: null,
        startAt: new Date(startMs).toISOString(),
        endAt: new Date(startMs + 7 * DAY_MS).toISOString(),
        productRules: Object.fromEntries(
          Object.entries(source.productRules).map(([productId, rule]) => [productId, { ...rule, sold: 0 }])
        ),
        featuredOnHome: false,
        stats: null,
        activity: [],
      };
    }
  }

  return {
    ...catalog,
    event: null,
    template,
    others: events,
    now,
  };
}

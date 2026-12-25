import { type Prisma } from "@repo/db";
import { toVnd } from "@repo/shared";
import { canUseMaterial, topsFromRolls } from "@repo/shared/materials";
import { computeSalePrice, discountPercent, saleState } from "@repo/shared/promotions";
import { isMeasurementKey } from "@repo/shared/sizing";
import { type AdminAttributeGroup } from "@/features/admin/modules/attributes";
import { prisma } from "../../../core/server/db.server";
import {
  type AdminProductAttributeOption,
  type AdminProductCategory,
  type AdminProductDetail,
  type AdminProductEditorOptions,
  type AdminProductItem,
  type AdminProductMaterialOption,
  type AdminProductSaleEventRef,
  type AdminProductSizeChart,
  type ProductSetItem,
} from "../types/products.types";
import { LOW_STOCK_THRESHOLD } from "../utils/products.utils";

const PRODUCT_LIST_INCLUDE = {
  category: { select: { id: true, name: true, nameEn: true, group: true } },
  material: { select: { name: true, nameEn: true } },
  variants: { select: { id: true, stock: true } },
} satisfies Prisma.ProductInclude;

type ProductWithList = Prisma.ProductGetPayload<{ include: typeof PRODUCT_LIST_INCLUDE }>;

function toAdminProductItem(p: ProductWithList): AdminProductItem {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    nameEn: p.nameEn,
    slug: p.slug,
    saleMode: p.saleMode,
    materialName: p.material?.name ?? null,
    materialNameEn: p.material?.nameEn ?? null,
    basePrice: toVnd(p.basePrice),
    images: p.images,
    soldCount: p.soldCount,
    isCustomFit: p.isCustomFit,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    categoryId: p.categoryId,
    categoryName: p.category.name,
    categoryNameEn: p.category.nameEn,
    categoryGroup: p.category.group,
    variantsCount: p.variants.length,
    totalStock: p.variants.reduce((sum, v) => sum + v.stock, 0),
    lowStockVariants: p.variants.filter((v) => v.stock <= LOW_STOCK_THRESHOLD).length,
    createdAt: p.createdAt,
  };
}

/** Query: danh sách sản phẩm kèm tồn kho theo SKU */
export async function getAdminProductsListQuery(): Promise<AdminProductItem[]> {
  try {
    const products = await prisma.product.findMany({
      include: PRODUCT_LIST_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: 300,
    });
    return products.map(toAdminProductItem);
  } catch (error) {
    console.error("Lỗi khi query danh sách sản phẩm Admin:", error);
    return [];
  }
}

/** Query: một dòng danh sách — cập nhật bảng sau khi đổi trạng thái */
export async function getAdminProductItemQuery(productId: string): Promise<AdminProductItem | null> {
  const product = await prisma.product.findUnique({ where: { id: productId }, include: PRODUCT_LIST_INCLUDE });
  return product ? toAdminProductItem(product) : null;
}

/** JSON món trong bộ có thể bị sửa tay ở DB — chỉ giữ phần tử đúng dạng */
function parseSetItems(value: Prisma.JsonValue): ProductSetItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const v = item as Record<string, unknown>;
    if (typeof v.label !== "string" || !v.label) return [];
    return [
      {
        label: v.label,
        labelEn: typeof v.labelEn === "string" ? v.labelEn : "",
        quantity: typeof v.quantity === "number" && v.quantity > 0 ? Math.round(v.quantity) : 1,
        materialId: typeof v.materialId === "string" ? v.materialId : null,
        materialColorId: typeof v.materialColorId === "string" ? v.materialColorId : null,
      },
    ];
  });
}

function parseColorImages(raw: unknown): { colorId: string; images: string[] }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item !== "object" || item === null) return null;
      const { colorId, images } = item as { colorId?: unknown; images?: unknown };
      if (typeof colorId !== "string" || !Array.isArray(images)) return null;
      const validImages = images.filter((img): img is string => typeof img === "string");
      return { colorId, images: validImages };
    })
    .filter((item): item is { colorId: string; images: string[] } => Boolean(item));
}

/** Query: chi tiết sản phẩm cho màn chi tiết */
export async function getAdminProductDetailQuery(productId: string): Promise<AdminProductDetail | null> {
  const now = new Date();
  const nowIso = now.toISOString();

  const [product, activeCandidates] = await Promise.all([
    prisma.product.findUnique({
      where: { id: productId },
      include: {
        attributes: { select: { attributeValueId: true } },
        collections: { select: { collectionId: true } },
        variants: {
          orderBy: { createdAt: "asc" },
          include: { _count: { select: { orderItems: true, cartItems: true } } },
        },
      },
    }),
    prisma.saleEvent.findMany({
      where: {
        status: { in: ["PUBLISHED", "PAUSED"] },
        endedEarlyAt: null,
        endAt: { gt: now },
      },
      orderBy: { startAt: "asc" },
      select: {
        id: true,
        name: true,
        nameEn: true,
        badge: true,
        badgeEn: true,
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
        productRules: {
          where: { productId },
          select: { overridePrice: true, quota: true, sold: true },
        },
      },
    }),
  ]);
  if (!product) return null;

  const basePrice = toVnd(product.basePrice);
  const collectionIds = new Set(product.collections.map((c) => c.collectionId));

  // Lọc các chương trình sale áp dụng cho sản phẩm này và tính giá sale theo đúng luật shared
  const matchedSales: (AdminProductSaleEventRef & { hasQuota: boolean })[] = [];
  for (const event of activeCandidates) {
    if (event.excludedProductIds.includes(product.id)) continue;
    if (event.excludeCustom && product.saleMode === "CUSTOM") continue;

    const inScope =
      event.scope === "ALL" ||
      (event.scope === "COLLECTIONS" && event.scopeIds.some((id) => collectionIds.has(id))) ||
      (event.scope === "CATEGORIES" && event.scopeIds.includes(product.categoryId)) ||
      (event.scope === "PRODUCTS" && event.scopeIds.includes(product.id));
    if (!inScope) continue;

    const state = saleState(
      {
        status: event.status,
        startAt: event.startAt.toISOString(),
        endAt: event.endAt.toISOString(),
        endedEarlyAt: event.endedEarlyAt ? event.endedEarlyAt.toISOString() : null,
      },
      nowIso
    );
    if (state !== "RUNNING" && state !== "SCHEDULED" && state !== "PAUSED") continue;

    const ruleRow = event.productRules[0];
    const overridePrice = ruleRow?.overridePrice != null ? toVnd(ruleRow.overridePrice) : null;
    const ruleValue = event.discountType === "PERCENTAGE" ? Number(event.value) : toVnd(event.value);
    const salePrice = computeSalePrice(basePrice, { discountType: event.discountType, value: ruleValue }, overridePrice);
    const hasQuota = ruleRow?.quota == null || ruleRow.sold < ruleRow.quota;

    matchedSales.push({
      id: event.id,
      name: event.name,
      nameEn: event.nameEn,
      badge: event.badge,
      badgeEn: event.badgeEn,
      state,
      salePrice,
      discountPercent: discountPercent(basePrice, salePrice),
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      isWinning: false,
      hasQuota,
    });
  }

  // Đánh dấu chương trình đang chạy có giá thấp nhất (còn suất) là giá đang áp dụng thực tế
  const runningEligible = matchedSales.filter((s) => s.state === "RUNNING" && s.hasQuota && s.salePrice < basePrice);
  if (runningEligible.length > 0) {
    const lowest = runningEligible.reduce((best, cur) => (cur.salePrice < best.salePrice ? cur : best));
    lowest.isWinning = true;
  }

  const saleEvents: AdminProductSaleEventRef[] = matchedSales.map(({ hasQuota: _hasQuota, ...rest }) => rest);

  return {
    id: product.id,
    code: product.code,
    name: product.name,
    nameEn: product.nameEn,
    slug: product.slug,
    description: product.description,
    descriptionEn: product.descriptionEn,
    categoryId: product.categoryId,
    saleMode: product.saleMode,
    setItems: parseSetItems(product.setItems),
    leadTimeDays: product.leadTimeDays,
    customMeasurementKeys: (product.customMeasurementKeys ?? []).filter(isMeasurementKey),
    materialId: product.materialId,
    materialColorId: product.materialColorId,
    sizeChartId: product.sizeChartId,
    basePrice,
    images: product.images,
    primaryColorId: product.primaryColorId,
    colorImages: parseColorImages(product.colorImages),
    isActive: product.isActive,
    isCustomFit: product.isCustomFit,
    isFeatured: product.isFeatured,
    soldCount: product.soldCount,
    attributeIds: product.attributes.map((a) => a.attributeValueId),
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      colorId: v.colorId,
      color: v.color,
      price: v.price === null ? null : toVnd(v.price),
      stock: v.stock,
      inUse: v._count.orderItems > 0 || v._count.cartItems > 0,
    })),
    saleEvents,
    updatedAt: product.updatedAt.toISOString(),
  };
}

/** Query: loại sản phẩm theo thứ tự cây, kèm nhóm hàng và bảng size mặc định (nhóm gốc không có bảng size) */
export async function getAdminProductCategoriesQuery(): Promise<AdminProductCategory[]> {
  const categories = await prisma.category.findMany({
    select: { id: true, name: true, group: true, parentId: true, position: true, defaultSizeChartId: true },
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
  const roots = categories.filter((c) => c.parentId === null);
  return roots.flatMap((root) => [
    {
      id: root.id,
      name: root.name,
      label: root.name,
      group: root.group,
      parentId: null,
      defaultSizeChartId: root.defaultSizeChartId,
    },
    ...categories
      .filter((c) => c.parentId === root.id)
      .map((child) => ({
        id: child.id,
        name: child.name,
        label: `${root.name} › ${child.name}`,
        group: child.group,
        parentId: root.id,
        defaultSizeChartId: child.defaultSizeChartId,
      })),
  ]);
}

/**
 * Query: dữ liệu kế thừa cho màn chi tiết sản phẩm — loại sản phẩm, bảng size, chất liệu (kèm thông số),
 * thuộc tính màu / size / đặc tính thiết kế
 */
export async function getAdminProductEditorOptionsQuery(): Promise<AdminProductEditorOptions> {
  const [categories, charts, materials, attributes, designGroups, rawColorGroup] = await Promise.all([
    getAdminProductCategoriesQuery(),
    prisma.sizeChart.findMany({
      select: {
        id: true,
        name: true,
        group: true,
        isActive: true,
        rows: { select: { sizeLabel: true }, orderBy: { position: "asc" } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.material.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
      include: {
        fabrics: {
          where: { isActive: true },
          select: { remainingMeters: true },
        },
      },
    }),
    prisma.attributeValue.findMany({
      orderBy: [{ group: { position: "asc" } }, { position: "asc" }],
      include: { group: { select: { code: true } } },
    }),
    // Màu / size là biến thể SKU, còn lại là đặc tính thiết kế (kể cả nhóm admin tự thêm)
    prisma.attributeGroup.findMany({
      where: { code: { notIn: ["COLOR", "SIZE"] } },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        nameEn: true,
        description: true,
        descriptionEn: true,
        isActive: true,
        applicableGroups: true,
        allowMultiple: true,
      },
    }),
    prisma.attributeGroup.findUnique({
      where: { code: "COLOR" },
      include: { _count: { select: { values: true } } },
    }),
  ]);

  const sizeCharts: AdminProductSizeChart[] = charts.map(({ rows, ...chart }) => ({
    ...chart,
    sizeLabels: rows.map((row) => row.sizeLabel),
  }));

  const colorAttrById = new Map(
    attributes
      .filter((a) => a.group.code === "COLOR")
      .map((a) => [a.id, { name: a.name, nameEn: a.nameEn, hex: a.hex }])
  );

  const parseMaterialColorImageMap = (raw: Prisma.JsonValue) => {
    const map = new Map<string, string>();
    if (!Array.isArray(raw)) return map;
    for (const item of raw) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const entry = item as Record<string, unknown>;
      const colorId = typeof entry.colorId === "string" ? entry.colorId : "";
      if (!colorId) continue;
      const primary = typeof entry.image === "string" && entry.image ? entry.image : null;
      const firstInList = Array.isArray(entry.images)
        ? entry.images.find((img): img is string => typeof img === "string" && Boolean(img)) ?? null
        : null;
      const src = primary ?? firstInList;
      if (src) map.set(colorId, src);
    }
    return map;
  };

  const materialOptions: AdminProductMaterialOption[] = materials.map((m) => {
    const rolls = m.fabrics.map((fabric) => ({ remainingMeters: Number(fabric.remainingMeters) }));
    const metersPerTop = m.metersPerTop === null ? null : Number(m.metersPerTop);
    const remainingMeters = Math.round(rolls.reduce((sum, roll) => sum + roll.remainingMeters, 0) * 100) / 100;
    const topsAvailable = topsFromRolls(rolls, metersPerTop);
    const colorImgMap = parseMaterialColorImageMap(m.colorImages);
    const materialColors = m.colorIds.flatMap((cid) => {
      const attr = colorAttrById.get(cid);
      if (!attr) return [];
      return [
        {
          colorId: cid,
          name: attr.name,
          nameEn: attr.nameEn,
          hex: attr.hex,
          image: colorImgMap.get(cid) ?? null,
        },
      ];
    });
    const cover = materialColors.find((c) => c.image)?.image ?? m.closeupImages[0] ?? null;

    return {
      id: m.id,
      code: m.code,
      name: m.name,
      cover,
      colors: materialColors,
      composition: Array.isArray(m.composition)
        ? m.composition.flatMap((item) => {
            if (!item || typeof item !== "object" || Array.isArray(item)) return [];
            const { fiber, percent } = item as Record<string, unknown>;
            return typeof fiber === "string" && typeof percent === "number" ? [{ fiber, percent }] : [];
          })
        : [],
      metrics: {
        stretch: m.stretch,
        thickness: m.thickness,
        drape: m.drape,
        sheerness: m.sheerness,
        sheen: m.sheen,
      },
      careCodes: m.careCodes,
      metersPerTop,
      metersPerPants: m.metersPerPants === null ? null : Number(m.metersPerPants),
      isActive: canUseMaterial(m.status),
      rollCount: rolls.length,
      remainingMeters,
      topsAvailable,
    };
  });

  const attributeOptions: AdminProductAttributeOption[] = attributes.map((a) => ({
    id: a.id,
    group: a.group.code,
    code: a.code,
    name: a.name,
    hex: a.hex,
    isActive: a.isActive,
  }));

  const colorGroup: AdminAttributeGroup | null = rawColorGroup
    ? {
        id: rawColorGroup.id,
        code: rawColorGroup.code,
        name: rawColorGroup.name,
        nameEn: rawColorGroup.nameEn,
        description: rawColorGroup.description,
        descriptionEn: rawColorGroup.descriptionEn,
        icon: rawColorGroup.icon ?? null,
        isSystem: rawColorGroup.isSystem,
        isActive: rawColorGroup.isActive ?? true,
        applicableGroups: rawColorGroup.applicableGroups ?? [],
        showInFilter: rawColorGroup.showInFilter ?? true,
        allowMultiple: rawColorGroup.allowMultiple ?? true,
        position: rawColorGroup.position,
        valueCount: rawColorGroup._count.values,
      }
    : null;

  return { categories, sizeCharts, materials: materialOptions, attributes: attributeOptions, designGroups, colorGroup };
}

import { prisma } from "../../../core/server/db.server";
import { type AdminAttributeData, type AdminAttributeGroup, type AdminAttributeValue } from "../types/attributes.types";
import { isColorFamily, isVariantGroup } from "../utils/attributeMeta";

const norm = (value: string) => value.trim().toLowerCase();

/**
 * Query: nhóm thuộc tính theo thứ tự + mọi giá trị, kèm số SKU đang dùng cho màu/size
 * và số sản phẩm đang gắn cho các nhóm đặc tính thiết kế.
 */
export async function getAdminAttributeDataQuery(): Promise<AdminAttributeData> {
  const [groups, values, byColorId, byColorName, bySize] = await Promise.all([
    prisma.attributeGroup.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { values: true } } },
    }),
    prisma.attributeValue.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
      include: {
        group: { select: { code: true } },
        _count: { select: { products: true } },
      },
    }),
    prisma.productVariant.groupBy({ by: ["colorId"], _count: { _all: true }, where: { colorId: { not: null } } }),
    prisma.productVariant.groupBy({
      by: ["color"],
      _count: { _all: true },
      where: { colorId: null, color: { not: null } },
    }),
    prisma.productVariant.groupBy({ by: ["size"], _count: { _all: true } }),
  ]);

  const colorIdCount = new Map<string, number>();
  for (const row of byColorId) {
    if (!row.colorId) continue;
    colorIdCount.set(row.colorId, row._count._all);
  }
  const colorNameCount = new Map<string, number>();
  for (const row of byColorName) {
    if (!row.color) continue;
    colorNameCount.set(norm(row.color), (colorNameCount.get(norm(row.color)) ?? 0) + row._count._all);
  }
  const sizeCount = new Map(bySize.map((row) => [row.size.toUpperCase(), row._count._all]));

  const groupItems: AdminAttributeGroup[] = groups.map((group) => ({
    id: group.id,
    code: group.code,
    name: group.name,
    nameEn: group.nameEn,
    description: group.description,
    descriptionEn: group.descriptionEn,
    icon: group.icon ?? null,
    isSystem: group.isSystem,
    isActive: group.isActive ?? true,
    applicableGroups: group.applicableGroups ?? [],
    showInFilter: group.showInFilter ?? true,
    allowMultiple: group.allowMultiple ?? true,
    position: group.position,
    valueCount: group._count.values,
  }));

  const valueItems: AdminAttributeValue[] = values.map((value) => {
    const isVariant = isVariantGroup(value.group.code);
    return {
      id: value.id,
      groupId: value.groupId,
      group: value.group.code,
      code: value.code,
      name: value.name,
      nameEn: value.nameEn,
      description: value.description,
      descriptionEn: value.descriptionEn,
      hex: value.hex,
      family: isColorFamily(value.family) ? value.family : null,
      imageUrl: value.imageUrl,
      isActive: value.isActive,
      position: value.position,
      skuCount:
        value.group.code === "COLOR"
          ? (colorIdCount.get(value.id) ?? 0) + (colorNameCount.get(norm(value.name)) ?? 0)
          : value.group.code === "SIZE"
            ? (sizeCount.get(value.code) ?? 0)
            : null,
      productCount: isVariant ? null : value._count.products,
    };
  });

  return { groups: groupItems, values: valueItems };
}

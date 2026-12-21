import { type Prisma } from "@repo/db";
import { canUseMaterial } from "@repo/shared/materials";
import { prisma } from "../../../core/server/db.server";
import {
  type AdminMaterialDetail,
  type AdminMaterialListItem,
  type CompositionItem,
  type MaterialColorImage,
  type MaterialMetrics,
  type ProcessStep,
} from "../types/materials.types";
import { isCareCode, isFiber, topsFromRolls, type Season } from "../utils/materialMeta";

/** JSON trong DB có thể bị sửa tay — chỉ giữ phần tử đúng dạng */
function parseComposition(value: Prisma.JsonValue): CompositionItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const { fiber, percent } = item as Record<string, unknown>;
    return isFiber(fiber) && typeof percent === "number" ? [{ fiber, percent }] : [];
  });
}

function parseSteps(value: Prisma.JsonValue): ProcessStep[] {
  if (!Array.isArray(value)) return [];
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const step = item as Record<string, unknown>;
    return text(step.title)
      ? [{ title: text(step.title), titleEn: text(step.titleEn), detail: text(step.detail), detailEn: text(step.detailEn) }]
      : [];
  });
}

function parseColorImages(value: Prisma.JsonValue): MaterialColorImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const ci = item as Record<string, unknown>;
    const colorId = typeof ci.colorId === "string" ? ci.colorId : "";
    if (!colorId) return [];

    const images: string[] = Array.isArray(ci.images)
      ? ci.images.filter((img): img is string => typeof img === "string" && Boolean(img))
      : typeof ci.image === "string" && ci.image
        ? [ci.image]
        : [];
    const primaryImg = typeof ci.image === "string" && ci.image ? ci.image : images[0] ?? "";
    if (!primaryImg && images.length === 0) return [];

    return [
      {
        colorId,
        image: primaryImg || images[0]!,
        images: images.length > 0 ? images : [primaryImg],
      },
    ];
  });
}

type MetricColumns = Record<keyof MaterialMetrics, number | null>;
const toMetrics = (m: MetricColumns): MaterialMetrics => ({
  stretch: m.stretch,
  thickness: m.thickness,
  drape: m.drape,
  sheerness: m.sheerness,
  sheen: m.sheen,
});

const decimalToNumber = (value: Prisma.Decimal | null) => (value === null ? null : Number(value));

/** Query: danh sách chất liệu kèm tồn kho vải (chỉ cây đang dùng) */
export async function getAdminMaterialsQuery(): Promise<AdminMaterialListItem[]> {
  const [materials, colors] = await Promise.all([
    prisma.material.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
      include: { fabrics: { where: { isActive: true }, select: { remainingMeters: true } } },
    }),
    prisma.attributeValue.findMany({
      where: { group: { code: "COLOR" } },
      select: { id: true, name: true, hex: true },
    }),
  ]);
  const colorMap = new Map(colors.map((c) => [c.id, c]));

  return materials.map((material) => {
    const rolls = material.fabrics.map((fabric) => ({
      remainingMeters: Number(fabric.remainingMeters),
      metersPerTop: null,
    }));
    const metersPerTop = decimalToNumber(material.metersPerTop);
    const colorImages = parseColorImages(material.colorImages);
    const colorSlides = material.colorIds.flatMap((cid) => {
      const entry = colorImages.find((ci) => ci.colorId === cid);
      const src = entry?.image || entry?.images?.[0];
      if (!src) return [];
      const color = colorMap.get(cid);
      return [{ src, label: color?.name, hex: color?.hex ?? undefined }];
    });
    const slides =
      material.colorIds.length > 0
        ? colorSlides
        : material.closeupImages.map((src) => ({ src }));
    const cover = slides[0]?.src ?? null;
    return {
      id: material.id,
      code: material.code,
      name: material.name,
      origin: material.origin,
      cover,
      slides,
      composition: parseComposition(material.composition),
      metrics: toMetrics(material),
      seasons: material.seasons as Season[],
      metersPerTop,
      isActive: canUseMaterial(material.status),
      status: material.status,
      rollCount: rolls.length,
      remainingMeters: Math.round(rolls.reduce((sum, roll) => sum + roll.remainingMeters, 0) * 100) / 100,
      topsAvailable: topsFromRolls(rolls, metersPerTop),
    };
  });
}

/** Query: chi tiết một chất liệu kèm các cây vải trong kho */
export async function getAdminMaterialDetailQuery(id: string): Promise<AdminMaterialDetail | null> {
  const [material, colors, setReferences] = await Promise.all([
    prisma.material.findUnique({
      where: { id },
      include: {
        _count: { select: { fabrics: true, products: true } },
        fabrics: {
          where: { isActive: true },
          orderBy: { remainingMeters: "desc" },
          select: {
            id: true,
            code: true,
            remainingMeters: true,
            lowStockThreshold: true,
            colorValue: { select: { name: true } },
          },
        },
      },
    }),
    prisma.attributeValue.findMany({
      where: {
        group: { code: "COLOR" },
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        nameEn: true,
        hex: true,
      },
      orderBy: { position: "asc" },
    }),
    prisma.product.count({ where: { setItems: { array_contains: [{ materialId: id }] } } }),
  ]);

  if (!material) return null;
  return {
    id: material.id,
    code: material.code,
    name: material.name,
    nameEn: material.nameEn,
    origin: material.origin,
    originEn: material.originEn,
    description: material.description,
    descriptionEn: material.descriptionEn,
    colorIds: material.colorIds ?? [],
    colorImages: parseColorImages(material.colorImages),
    availableColors: colors
      .filter((c): c is typeof c & { hex: string } => Boolean(c.hex))
      .map((c) => ({
        id: c.id,
        name: c.name,
        nameEn: c.nameEn,
        hex: c.hex,
      })),
    composition: parseComposition(material.composition),
    processSteps: parseSteps(material.processSteps),
    closeupImages: material.closeupImages,
    videoUrl: material.videoUrl,
    metrics: toMetrics(material),
    seasons: material.seasons as Season[],
    careCodes: material.careCodes.filter(isCareCode),
    careNote: material.careNote,
    careNoteEn: material.careNoteEn,
    metersPerTop: decimalToNumber(material.metersPerTop),
    metersPerPants: decimalToNumber(material.metersPerPants),
    isActive: canUseMaterial(material.status),
    status: material.status,
    canDelete: material._count.fabrics === 0 && material._count.products === 0 && setReferences === 0,
    rolls: material.fabrics.map((fabric) => ({
      id: fabric.id,
      code: fabric.code,
      name: fabric.colorValue ? `${material.name} · ${fabric.colorValue.name}` : material.name,
      color: fabric.colorValue?.name ?? null,
      remainingMeters: Number(fabric.remainingMeters),
      isLow: fabric.remainingMeters.lessThan(fabric.lowStockThreshold),
    })),
    updatedAt: material.updatedAt.toISOString(),
  };
}

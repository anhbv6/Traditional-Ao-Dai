import type { CSSProperties } from "react";
import { Flower2, Leaf, Snowflake, Sun, type LucideIcon } from "lucide-react";
import type { Fiber, MaterialSwatchDto, PublicMaterialDto, Season } from "@repo/shared/materials";

export interface FabricImageSlide {
  src: string;
  swatchId?: string;
  swatchName?: string;
}

/** Biểu tượng 4 mùa dùng chung giữa thẻ vải ngoài danh sách và hộp thoại chi tiết */
export const FABRIC_SEASON_ICONS: Record<Season, LucideIcon> = {
  SPRING: Flower2,
  SUMMER: Sun,
  AUTUMN: Leaf,
  WINTER: Snowflake,
};

/** Sợi chính = phần trăm lớn nhất trong thành phần */
export function mainFiber(material: Pick<PublicMaterialDto, "composition">): Fiber | undefined {
  return [...material.composition].sort((a, b) => b.percent - a.percent)[0]?.fiber;
}

/** Danh sách màu an toàn (tương thích cả payload mới có swatches lẫn cache cũ chỉ có colors) */
export function resolveMaterialSwatches(
  material: Pick<PublicMaterialDto, "code" | "colors" | "swatches">,
): MaterialSwatchDto[] {
  if (Array.isArray(material.swatches) && material.swatches.length > 0) {
    return material.swatches;
  }
  return material.colors.map((name, index) => ({
    id: `${material.code}-color-${index}`,
    name,
    hex: null,
    image: null,
    inStock: true,
  }));
}

/** Ảnh bìa mặc định: ưu tiên ảnh cận đầu tiên, thiếu thì lấy ảnh mẫu của màu đầu tiên */
export function resolveMaterialCover(
  material: Pick<PublicMaterialDto, "code" | "colors" | "swatches" | "closeupImages">,
): string | undefined {
  if (material.closeupImages[0]) return material.closeupImages[0];
  return resolveMaterialSwatches(material).find((swatch) => Boolean(swatch.image))?.image ?? undefined;
}

/**
 * Tạo danh sách slide ảnh không trùng lặp từ ảnh cận + ảnh mẫu theo từng màu.
 * Gắn kèm `swatchId` / `swatchName` khi ảnh khớp màu để đồng bộ khi chọn chấm màu hoặc tự trôi ảnh.
 */
export function buildFabricImageSlides(
  material: Pick<PublicMaterialDto, "code" | "colors" | "swatches" | "closeupImages">,
): FabricImageSlide[] {
  const swatches = resolveMaterialSwatches(material);
  const swatchByImage = new Map<string, MaterialSwatchDto>();
  for (const swatch of swatches) {
    if (swatch.image && !swatchByImage.has(swatch.image)) {
      swatchByImage.set(swatch.image, swatch);
    }
  }

  const seen = new Set<string>();
  const slides: FabricImageSlide[] = [];

  for (const src of material.closeupImages) {
    if (!src || seen.has(src)) continue;
    seen.add(src);
    const matched = swatchByImage.get(src);
    slides.push({ src, swatchId: matched?.id, swatchName: matched?.name });
  }

  for (const swatch of swatches) {
    if (!swatch.image || seen.has(swatch.image)) continue;
    seen.add(swatch.image);
    slides.push({ src: swatch.image, swatchId: swatch.id, swatchName: swatch.name });
  }

  return slides;
}

/**
 * "Mặt vải" vẽ bằng CSS khi chất liệu chưa có ảnh cận — mỗi loại sợi một kiểu dệt gợi hình,
 * màu lấy từ token thương hiệu để tự đổi theo chế độ sáng / tối.
 */
const WEAVE: Record<"silk" | "linen" | "brocade" | "sheer" | "plain", CSSProperties> = {
  silk: {
    backgroundColor: "var(--accent-color)",
    backgroundImage:
      "linear-gradient(115deg, transparent 20%, color-mix(in oklab, white 45%, transparent) 38%, transparent 55%), linear-gradient(160deg, color-mix(in oklab, var(--primary-color) 35%, transparent), transparent 70%)",
  },
  linen: {
    backgroundColor: "var(--bg-secondary)",
    backgroundImage:
      "repeating-linear-gradient(0deg, color-mix(in oklab, var(--text-light) 22%, transparent) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, color-mix(in oklab, var(--text-light) 18%, transparent) 0 1px, transparent 1px 5px)",
  },
  brocade: {
    backgroundColor: "var(--primary-color)",
    backgroundImage:
      "radial-gradient(circle at 50% 50%, color-mix(in oklab, var(--sale-glow) 55%, transparent) 0 2px, transparent 3px), repeating-linear-gradient(45deg, color-mix(in oklab, var(--sale-glow) 22%, transparent) 0 1px, transparent 1px 14px), repeating-linear-gradient(-45deg, color-mix(in oklab, var(--sale-glow) 22%, transparent) 0 1px, transparent 1px 14px)",
    backgroundSize: "20px 20px, auto, auto",
  },
  sheer: {
    backgroundColor: "var(--bg-card)",
    backgroundImage:
      "radial-gradient(120% 80% at 20% 10%, color-mix(in oklab, var(--accent-color) 45%, transparent), transparent 60%), radial-gradient(90% 70% at 85% 90%, color-mix(in oklab, var(--accent-color) 30%, transparent), transparent 65%)",
  },
  plain: {
    backgroundColor: "var(--bg-secondary)",
    backgroundImage:
      "repeating-linear-gradient(135deg, color-mix(in oklab, var(--accent-color) 25%, transparent) 0 2px, transparent 2px 9px)",
  },
};

const FIBER_WEAVE: Record<Fiber, keyof typeof WEAVE> = {
  SILK: "silk",
  COTTON: "plain",
  LINEN: "linen",
  HEMP: "linen",
  BAMBOO: "linen",
  VISCOSE: "silk",
  POLYESTER: "plain",
  SPANDEX: "plain",
  NYLON: "sheer",
  WOOL: "linen",
  OTHER: "plain",
};

/** Chọn kiểu mặt vải fallback theo thanh đo và sợi chính */
export function weaveStyle(
  fiber: Fiber | undefined,
  metrics: { sheen: number | null; thickness: number | null; sheerness: number | null },
): CSSProperties {
  if ((metrics.sheen ?? 0) >= 5 && (metrics.thickness ?? 0) >= 4) return WEAVE.brocade;
  if ((metrics.sheerness ?? 0) >= 4) return WEAVE.sheer;
  return WEAVE[fiber ? FIBER_WEAVE[fiber] : "plain"];
}

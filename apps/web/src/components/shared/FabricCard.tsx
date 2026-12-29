"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Images } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MaterialSwatchDto, PublicMaterialDto } from "@repo/shared/materials";
import { cn } from "@/lib/utils";
import { AppTooltip, AppTooltipProvider } from "./AppTooltip";
import {
  buildFabricImageSlides,
  FABRIC_SEASON_ICONS,
  mainFiber,
  resolveMaterialSwatches,
  weaveStyle,
} from "./fabricCard.utils";

const MAX_CARD_SWATCHES = 5;
const DEFAULT_AUTOPLAY_MS = 3600;

export interface FabricCardProps {
  material: PublicMaterialDto;
  /** Bấm vào thẻ để mở chi tiết (truyền kèm mã màu đang hiển thị nếu có) */
  onSelect?: (swatchId?: string) => void;
  /** Tự động trôi qua nhiều ảnh mẫu của chất liệu (mặc định bật, không kéo tay được) */
  autoPlay?: boolean;
  /** Chu kỳ chuyển ảnh tự động (ms) */
  autoPlayIntervalMs?: number;
  /** Độ trễ lệch nhịp khởi động giữa các thẻ cùng hàng (ms) */
  autoPlayDelayMs?: number;
  /** Ưu tiên tải ảnh bìa (LCP) cho hàng đầu tiên */
  priority?: boolean;
  /** Thuộc tính `sizes` cho `next/image` */
  imageSizes?: string;
  className?: string;
}

/**
 * Thẻ chất liệu vải dùng chung toàn storefront (Thư mục vải, gợi ý chất liệu, may đo...):
 * - Khung ảnh đứng 3:4 gọn gàng, tối đa 5 thẻ/hàng trên màn rộng.
 * - Ảnh tự trôi êm khi có nhiều ảnh (không kéo tay được), hover phóng sâu mặt vải và tạm dừng trôi.
 * - Bấm chấm màu bên ngoài để cố định đúng ảnh màu đó; biểu tượng mùa & số ảnh phủ gọn không nền hộp.
 */
export function FabricCard({
  material,
  onSelect,
  autoPlay = true,
  autoPlayIntervalMs = DEFAULT_AUTOPLAY_MS,
  autoPlayDelayMs = 0,
  priority = false,
  imageSizes = "(min-width: 1280px) 18vw, (min-width: 1024px) 23vw, (min-width: 640px) 31vw, 46vw",
  className,
}: FabricCardProps) {
  const t = useTranslations("FabricsPage");
  const swatches = useMemo(() => resolveMaterialSwatches(material), [material]);
  const slides = useMemo(() => buildFabricImageSlides(material), [material]);

  const [activeIndex, setActiveIndex] = useState(0);
  // Chỉ mount <Image> của các slide đã/sắp hiển thị để tránh tải hàng trăm ảnh ẩn ngay lúc mở trang
  const [loadedSlides, setLoadedSlides] = useState<number[]>([0]);
  const [lockedSwatchId, setLockedSwatchId] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const activeSlide = slides[safeIndex];
  const mediaCount = slides.length + (material.videoUrl ? 1 : 0);

  // Tự trôi ảnh theo chu kỳ khi có >= 2 ảnh, chưa bị người dùng khóa màu và không đang rê chuột xem cận
  useEffect(() => {
    if (!autoPlay || slides.length <= 1 || lockedSwatchId || isHovered) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let intervalId: ReturnType<typeof setInterval> | null = null;
    const startTimer = setTimeout(() => {
      intervalId = setInterval(() => {
        setActiveIndex((prev) => {
          const next = (prev + 1) % slides.length;
          setLoadedSlides((current) => (current.includes(next) ? current : [...current, next]));
          return next;
        });
      }, autoPlayIntervalMs);
    }, autoPlayDelayMs);

    return () => {
      clearTimeout(startTimer);
      if (intervalId) clearInterval(intervalId);
    };
  }, [autoPlay, autoPlayDelayMs, autoPlayIntervalMs, isHovered, lockedSwatchId, slides.length]);

  const primaryComposition = useMemo(
    () => [...material.composition].sort((a, b) => b.percent - a.percent)[0],
    [material.composition],
  );
  const specParts = [
    primaryComposition ? `${primaryComposition.percent}% ${t(`fiber.${primaryComposition.fiber}`)}` : null,
    material.widthCm ? t("detail.width", { cm: material.widthCm }) : null,
  ].filter(Boolean);

  const extraSwatches = swatches.length - MAX_CARD_SWATCHES;
  const activeSwatchId = lockedSwatchId ?? activeSlide?.swatchId ?? null;
  const lockedSwatch = lockedSwatchId ? swatches.find((s) => s.id === lockedSwatchId) ?? null : null;

  const handleSelectSwatch = (swatch: MaterialSwatchDto, event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();

    // Bấm lại đúng màu đang khóa → mở khóa để ảnh tự trôi lại
    if (lockedSwatchId === swatch.id) {
      setLockedSwatchId(null);
      return;
    }

    setLockedSwatchId(swatch.id);
    if (swatch.image) {
      const slideIdx = slides.findIndex((slide) => slide.src === swatch.image);
      if (slideIdx >= 0) {
        setLoadedSlides((current) => (current.includes(slideIdx) ? current : [...current, slideIdx]));
        setActiveIndex(slideIdx);
      }
    }
  };

  const handleArticleClick = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("[data-swatch-control]")) return;
    onSelect?.(activeSwatchId ?? undefined);
  };

  return (
    <article
      onClick={handleArticleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        "group w-full font-(family-name:--font-lora) text-(--text-main)",
        onSelect && "cursor-pointer",
        className,
      )}
    >
      {/* Khung ảnh vuông 1:1: ảnh tự trôi không kéo tay được, hover zoom sâu 1.12x, nhãn phủ không nền hộp */}
      <div className="relative aspect-square overflow-hidden bg-(--bg-secondary) select-none">
        <div className="pointer-events-none size-full transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform group-hover:scale-[1.12]">
          {slides.length > 0 ? (
            <div
              className="flex size-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${safeIndex * 100}%)` }}
            >
              {slides.map((slide, index) => {
                const shouldMount = index === 0 || index === safeIndex || loadedSlides.includes(index);
                return (
                  <div key={slide.src} className="relative h-full w-full shrink-0">
                    {shouldMount ? (
                      <Image
                        src={slide.src}
                        alt={slide.swatchName ? `${material.name} — ${slide.swatchName}` : material.name}
                        fill
                        draggable={false}
                        sizes={imageSizes}
                        priority={priority && index === 0}
                        className="object-cover select-none"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={weaveStyle(mainFiber(material), material.metrics)}
            />
          )}
        </div>

        {/* Chuyển sắc cực nhẹ ở mép trên & dưới để biểu tượng / số ảnh không nền luôn đọc rõ trên cả lụa trắng lẫn vải tối */}
        {material.seasons.length > 0 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-11 bg-linear-to-b from-black/28 to-transparent"
          />
        ) : null}
        {mediaCount > 1 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-black/26 to-transparent"
          />
        ) : null}

        {/* Biểu tượng mùa phù hợp góc trên trái — không khung nền */}
        {material.seasons.length > 0 ? (
          <AppTooltipProvider>
            <span
              aria-label={t("detail.seasons")}
              className="absolute left-2.5 top-2 z-10 inline-flex items-center gap-1.5 text-white [filter:drop-shadow(0_1px_2px_rgba(0,0,0,0.55))]"
            >
              {material.seasons.map((season) => {
                const Icon = FABRIC_SEASON_ICONS[season];
                const label = t(`season.${season}`);
                return (
                  <AppTooltip key={season} content={label} side="bottom">
                    <span
                      aria-label={label}
                      className="inline-flex items-center"
                    >
                      <Icon size={13} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                  </AppTooltip>
                );
              })}
            </span>
          </AppTooltipProvider>
        ) : null}

        {/* Bộ đếm ảnh / video góc dưới phải — không khung nền */}
        {mediaCount > 1 ? (
          <span className="pointer-events-none absolute bottom-2 right-2.5 z-10 inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.5)]">
            <Images size={12} strokeWidth={1.7} aria-hidden="true" />
            {mediaCount}
          </span>
        ) : null}
      </div>

      {/* Thông tin biên tập gọn gàng cho lưới 5 cột */}
      <div className="pt-3">
        <h3 className="min-w-0">
          <AppTooltip content={material.name} onlyWhenTruncated align="start">
            <button
              type="button"
              aria-haspopup={onSelect ? "dialog" : undefined}
              aria-label={t("card.open", { name: material.name })}
              onClick={(event) => {
                event.stopPropagation();
                onSelect?.(activeSwatchId ?? undefined);
              }}
              className="block max-w-full cursor-pointer truncate text-left font-(family-name:--font-playfair) text-[15.5px] font-semibold leading-snug text-(--text-main) transition-colors duration-300 hover:text-(--primary-ink) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring) group-hover:text-(--primary-ink)"
            >
              {material.name}
            </button>
          </AppTooltip>
        </h3>

        {specParts.length > 0 ? (
          <p className="mt-0.5 truncate text-xs text-(--text-light)">{specParts.join(" · ")}</p>
        ) : null}

        {material.origin ? (
          <AppTooltip content={material.origin} onlyWhenTruncated align="start">
            <p className="mt-0.5 truncate text-[11.5px] text-(--text-light)/80">{material.origin}</p>
          </AppTooltip>
        ) : null}

        {/* Chấm màu thật — bấm để chọn & hiển thị đúng ảnh màu đó */}
        {swatches.length > 0 ? (
          <div data-swatch-control className="mt-2 flex items-center gap-1.5">
            <div className="flex items-center gap-1.5" role="group" aria-label={t("detail.colors")}>
              {swatches.slice(0, MAX_CARD_SWATCHES).map((swatch) => {
                const isLocked = lockedSwatchId === swatch.id;
                const isShowing = activeSwatchId === swatch.id;
                return (
                  <AppTooltip key={swatch.id} content={swatch.name}>
                    <button
                      type="button"
                      aria-label={swatch.name}
                      aria-pressed={isLocked}
                      onClick={(event) => handleSelectSwatch(swatch, event)}
                      className={cn(
                        "size-3 shrink-0 cursor-pointer rounded-full border transition-all duration-200 hover:scale-115",
                        isLocked
                          ? "scale-115 border-(--primary-color) ring-2 ring-(--primary-color)/35"
                          : isShowing
                            ? "border-(--primary-color) ring-1 ring-(--primary-color)/40"
                            : "border-(--text-main)/25",
                      )}
                      style={swatch.hex ? { backgroundColor: swatch.hex } : undefined}
                    />
                  </AppTooltip>
                );
              })}
              {extraSwatches > 0 ? (
                <span className="text-[11px] tabular-nums text-(--text-light)">+{extraSwatches}</span>
              ) : null}
            </div>
            {lockedSwatch ? (
              <span className="ml-0.5 truncate text-[11px] text-(--text-light)">{lockedSwatch.name}</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

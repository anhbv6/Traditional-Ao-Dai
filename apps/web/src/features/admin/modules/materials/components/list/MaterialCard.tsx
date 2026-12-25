"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { MapPin } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminTooltip } from "@/features/admin/core/ui";
import { type AdminMaterialListItem } from "../../types/materials.types";
import { SEASONS, SEASON_ICONS } from "../../utils/materialMeta";
import { CompositionBar } from "../shared/CompositionBar";
import { MaterialSwatch } from "../shared/MaterialSwatch";
import { MaterialStatusBadge } from "../shared/MaterialStatusBadge";
import { MetricBars } from "../shared/MetricBars";

/** Dòng xuất xứ tự trôi ngang mượt mà khi chữ dài hơn khung thẻ; nếu vừa khung thì đứng yên */
function OriginMarquee({ text }: { text: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [marquee, setMarquee] = useState<{ overflow: boolean; duration: number }>({
    overflow: false,
    duration: 10,
  });

  useEffect(() => {
    const container = containerRef.current;
    const content = textRef.current;
    if (!container || !content) return;

    const measure = () => {
      const overflow = content.scrollWidth > container.clientWidth + 1;
      // ~32px/giây để đọc thoải mái, tối thiểu 8 giây một vòng
      const duration = Math.max(8, Math.round(((content.scrollWidth + 32) / 32) * 10) / 10);
      setMarquee((prev) =>
        prev.overflow === overflow && prev.duration === duration ? prev : { overflow, duration }
      );
    };

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div
      ref={containerRef}
      title={text}
      className={cn(
        "relative min-w-0 flex-1 overflow-hidden",
        marquee.overflow &&
          "motion-safe:[mask-image:linear-gradient(to_right,black_0,black_calc(100%-16px),transparent)]"
      )}
    >
      <div
        className={cn(
          "inline-flex w-max items-center whitespace-nowrap motion-reduce:w-full",
          marquee.overflow &&
            "gap-8 motion-safe:animate-[marquee-scroll_var(--marquee-duration,10s)_linear_infinite] hover:[animation-play-state:paused]"
        )}
        style={
          marquee.overflow ? ({ "--marquee-duration": `${marquee.duration}s` } as CSSProperties) : undefined
        }
      >
        <span ref={textRef} className={cn("motion-reduce:truncate", !marquee.overflow && "truncate")}>
          {text}
        </span>
        {marquee.overflow && (
          <span aria-hidden className="motion-reduce:hidden">
            {text}
          </span>
        )}
      </div>
    </div>
  );
}

/** Thẻ chất liệu: ô vải mẫu (trượt ảnh theo màu) → tên, xuất xứ, thành phần → thanh đo + mùa → định mức & kho */
export function MaterialCard({ material }: { material: AdminMaterialListItem }) {
  const t = useTranslations("AdminPage.materials");
  const format = useFormatter();

  const slides = material.slides;
  const canSlide = slides.length > 1;
  const [viewportRef, carousel] = useEmblaCarousel({ align: "start", watchDrag: canSlide });
  const subscribe = useCallback(
    (listener: () => void) => {
      carousel?.on("select", listener).on("reInit", listener);
      return () => {
        carousel?.off("select", listener).off("reInit", listener);
      };
    },
    [carousel]
  );
  const getSnapshot = useCallback(() => carousel?.selectedScrollSnap() ?? 0, [carousel]);
  const selected = useSyncExternalStore(subscribe, getSnapshot, () => 0);

  return (
    <article
      className={cn(
        ADMIN_CARD_CLASS,
        "group flex flex-col overflow-hidden transition-shadow hover:shadow-[0_12px_28px_-18px_rgba(9,9,11,0.45)]",
        !material.isActive && "opacity-70"
      )}
    >
      <MaterialSwatch src={slides.length === 1 ? slides[0]!.src : null} className="aspect-[5/2]">
        {canSlide && (
          <div ref={viewportRef} className="size-full cursor-grab overflow-hidden active:cursor-grabbing">
            <div className="flex h-full touch-pan-y select-none">
              {slides.map((slide, index) => (
                <div
                  key={`${slide.src}-${index}`}
                  className="relative h-full min-w-0 flex-[0_0_100%]"
                  role="group"
                  aria-label={t("media.slide", { index: index + 1, total: slides.length })}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh mẫu màu vải do admin tải lên */}
                  <img
                    src={slide.src}
                    alt=""
                    draggable={false}
                    className="size-full object-cover object-center"
                  />
                  {slide.label && (
                    <div className="pointer-events-none absolute bottom-3 left-2.5 inline-flex max-w-[65%] items-center gap-1.5 rounded-full bg-black/55 px-2 py-0.5 text-2xs font-medium text-white backdrop-blur-xs">
                      {slide.hex && (
                        <span
                          className="size-2 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: slide.hex }}
                          aria-hidden
                        />
                      )}
                      <span className="truncate">{slide.label}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {slides.length === 1 && slides[0]?.label && (
          <div className="pointer-events-none absolute bottom-3 left-2.5 inline-flex max-w-[65%] items-center gap-1.5 rounded-full bg-black/55 px-2 py-0.5 text-2xs font-medium text-white backdrop-blur-xs">
            {slides[0].hex && (
              <span
                className="size-2 shrink-0 rounded-full border border-white/40"
                style={{ backgroundColor: slides[0].hex }}
                aria-hidden
              />
            )}
            <span className="truncate">{slides[0].label}</span>
          </div>
        )}

        <span className="pointer-events-none absolute left-2.5 top-2.5 rounded bg-white/90 px-1.5 py-0.5 font-mono text-2xs font-semibold text-[#09090B] shadow-2xs">
          {material.code}
        </span>
        <MaterialStatusBadge status={material.status} className="pointer-events-none absolute right-2.5 top-2.5" />

        {canSlide && (
          <div className="absolute bottom-3 right-2.5 flex items-center gap-1 rounded-full bg-black/35 px-1.5 py-0.5 backdrop-blur-xs">
            {slides.map((slide, index) => (
              <button
                key={`${slide.src}-${index}`}
                type="button"
                aria-label={t("media.slide", { index: index + 1, total: slides.length })}
                aria-current={index === selected ? "true" : undefined}
                onClick={() => carousel?.scrollTo(index)}
                className="grid size-3.5 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full transition-colors",
                    index === selected ? "bg-white" : "bg-white/50"
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </MaterialSwatch>

      <Link
        href={`/admin/catalog/materials/${material.id}`}
        className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-2"
      >
        <div className="min-w-0">
          <h3 className="truncate text-body font-semibold text-[#09090B] group-hover:underline">{material.name}</h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#71717A]">
            <MapPin size={12} className="shrink-0" aria-hidden />
            <OriginMarquee text={material.origin ?? t("card.noOrigin")} />
          </div>
        </div>
        <CompositionBar items={material.composition} />

        <div className="space-y-2.5 border-t border-dashed border-[#E4E4E7] pt-3">
          <MetricBars metrics={material.metrics} className="w-full gap-2" />
          <div
            className="flex items-center justify-between gap-2 border-t border-dashed border-[#F4F4F5] pt-2.5"
            aria-label={t("field.seasons")}
          >
            <span className="text-xs text-[#71717A]">{t("field.seasons")}</span>
            <div className="flex items-center gap-1">
              {SEASONS.map((season) => {
                const Icon = SEASON_ICONS[season];
                const on = material.seasons.includes(season);
                return (
                  <AdminTooltip key={season} content={t(`season.${season}`)}>
                    <span
                      role="img"
                      aria-label={t(`season.${season}`)}
                      className={cn(
                        "grid size-6 place-items-center rounded-md",
                        on ? "bg-[#18181B] text-white" : "bg-[#F4F4F5] text-[#D4D4D8]"
                      )}
                    >
                      <Icon size={12} aria-hidden />
                    </span>
                  </AdminTooltip>
                );
              })}
            </div>
          </div>
        </div>

        <dl className="mt-auto grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-[#FAFAFA] px-2.5 py-2">
            <dt className="text-[#71717A]">{t("card.perTop")}</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums text-[#09090B]">
              {material.metersPerTop !== null ? `${format.number(material.metersPerTop)} m` : "—"}
            </dd>
          </div>
          <div className="rounded-lg bg-[#FAFAFA] px-2.5 py-2">
            <dt className="text-[#71717A]">{t("card.stock", { rolls: material.rollCount })}</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums text-[#09090B]">
              {format.number(material.remainingMeters)} m
              {material.topsAvailable !== null && (
                <span className="ml-1 font-sans text-xs font-normal text-[#71717A]">
                  ≈ {t("card.tops", { count: material.topsAvailable })}
                </span>
              )}
            </dd>
          </div>
        </dl>
      </Link>
    </article>
  );
}

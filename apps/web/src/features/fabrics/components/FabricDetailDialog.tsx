"use client";

import { useState } from "react";
import { MapPin, PlayCircle, Ruler } from "lucide-react";
import { useTranslations } from "next-intl";
import { MATERIAL_METRICS, METRIC_LEVELS } from "@repo/shared/materials";
import { ActionLink } from "@/components/shared/ActionLink";
import { AppDialog } from "@/components/shared/AppDialog";
import { AppTooltip } from "@/components/shared/AppTooltip";
import { resolveMaterialSwatches } from "@/components/shared/fabricCard.utils";
import { cn } from "@/lib/utils";
import { CARE_ICONS, SEASON_ICONS } from "../constants/fabricMeta";
import type { FabricMaterial, FabricSwatch } from "../types/fabrics.types";
import { FabricCover } from "./FabricCover";

/** Sắc độ từng phần sợi trong thanh thành phần — token thương hiệu, đậm → nhạt */
const COMPOSITION_TONES = [
  "bg-(--primary-color)",
  "bg-(--accent-color)",
  "bg-(--sale-gold)",
  "bg-(--text-light)",
  "bg-(--border)",
];

type Slide =
  | { kind: "image"; src: string; swatchId?: string; swatchName?: string; swatchHex?: string | null }
  | { kind: "video"; src: string }
  | { kind: "weave" };

function buildSlides(material: FabricMaterial, swatches: FabricSwatch[]): Slide[] {
  const swatchByImage = new Map<string, FabricSwatch>();
  for (const swatch of swatches) {
    if (swatch.image && !swatchByImage.has(swatch.image)) {
      swatchByImage.set(swatch.image, swatch);
    }
  }

  const seen = new Set<string>();
  const slides: Slide[] = [];

  for (const src of material.closeupImages) {
    if (!src || seen.has(src)) continue;
    seen.add(src);
    const matched = swatchByImage.get(src);
    slides.push({
      kind: "image",
      src,
      swatchId: matched?.id,
      swatchName: matched?.name,
      swatchHex: matched?.hex ?? null,
    });
  }

  for (const swatch of swatches) {
    if (!swatch.image || seen.has(swatch.image)) continue;
    seen.add(swatch.image);
    slides.push({
      kind: "image",
      src: swatch.image,
      swatchId: swatch.id,
      swatchName: swatch.name,
      swatchHex: swatch.hex,
    });
  }

  if (material.videoUrl) {
    slides.push({ kind: "video", src: material.videoUrl });
  }

  return slides.length > 0 ? slides : [{ kind: "weave" }];
}

/** Năm thanh đo 1–5: mỗi thanh 5 đốt mảnh, số căn phải đều */
function MetricScale({ material }: { material: FabricMaterial }) {
  const t = useTranslations("FabricsPage");
  const rated = MATERIAL_METRICS.filter((metric) => material.metrics[metric] !== null);
  if (rated.length === 0) return null;

  return (
    <dl aria-label={t("detail.feel")} className="space-y-2">
      {rated.map((metric) => {
        const value = material.metrics[metric] ?? 0;
        return (
          <div key={metric} className="grid grid-cols-[5.75rem_1fr] items-center gap-3">
            <dt className="text-[13px] text-(--text-main)">{t(`metric.${metric}`)}</dt>
            <dd className="flex items-center gap-3">
              <span className="flex flex-1 gap-1" aria-hidden="true">
                {METRIC_LEVELS.map((level) => (
                  <span
                    key={level}
                    className={cn(
                      "h-1.5 flex-1",
                      level <= value ? "bg-(--primary-color)" : "bg-(--bg-secondary)",
                    )}
                  />
                ))}
              </span>
              <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-(--text-light)">
                {t("detail.level", { value })}
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Tạo đường dẫn kèm ngữ cảnh chất liệu đang xem (mã, tên, màu hiện tại) */
function buildFabricHandoffHref(pathname: "/contact" | "/custom", material: FabricMaterial, colorName?: string) {
  const params = new URLSearchParams({
    fabric: material.code,
    fabricName: material.name,
  });
  if (colorName) params.set("color", colorName);
  return `${pathname}?${params.toString()}`;
}

/** Nội dung 2 cột gọn trong hộp thoại */
function FabricDetailBody({
  material,
  swatches,
  slides,
  activeSlideIndex,
  onSelectSlide,
}: {
  material: FabricMaterial;
  swatches: FabricSwatch[];
  slides: Slide[];
  activeSlideIndex: number;
  onSelectSlide: (index: number) => void;
}) {
  const t = useTranslations("FabricsPage");
  const composition = [...material.composition].sort((a, b) => b.percent - a.percent);
  const swatchesWithoutImage = swatches.filter((swatch) => !swatch.image);
  const currentSlide = slides[Math.min(activeSlideIndex, slides.length - 1)];

  return (
    <div className="grid gap-7 pt-1 md:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]">
      {/* Cột trái: ảnh vuông + dải ảnh nhỏ (tên màu nổi góc ảnh) + thành phần sợi */}
      <div className="space-y-3.5">
        <div>
          <div className="relative aspect-square w-full overflow-hidden bg-(--bg-secondary)">
            {currentSlide.kind === "video" ? (
              <video
                src={currentSlide.src}
                controls
                playsInline
                className="absolute inset-0 size-full object-cover"
                aria-label={t("detail.video")}
              />
            ) : (
              <FabricCover
                material={material}
                src={currentSlide.kind === "image" ? currentSlide.src : undefined}
                sizes="(min-width: 768px) 360px, 100vw"
                className="absolute inset-0 size-full"
              />
            )}

            {/* Tên màu nổi trực tiếp ở góc dưới trái ảnh lớn — không viền, không khung nền */}
            {currentSlide.kind === "image" && currentSlide.swatchName ? (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-black/42 via-black/14 to-transparent"
                />
                <span className="pointer-events-none absolute bottom-2.5 left-3 z-10 inline-flex items-center gap-2 text-[13px] font-medium text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.65)]">
                  {currentSlide.swatchHex ? (
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.65)]"
                      style={{ backgroundColor: currentSlide.swatchHex }}
                    />
                  ) : null}
                  {currentSlide.swatchName}
                </span>
              </>
            ) : null}

            {currentSlide.kind === "weave" ? (
              <span className="pointer-events-none absolute bottom-2.5 left-3 z-10 text-[11px] text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.55)]">
                {t("detail.noPhoto")}
              </span>
            ) : null}
          </div>

          {slides.length > 1 ? (
            <div className="mt-2 grid grid-cols-5 gap-2" role="tablist" aria-label={t("detail.gallery")}>
              {slides.map((slide, index) => {
                const isActive = index === activeSlideIndex;
                return (
                  <button
                    key={index}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={
                      slide.kind === "video"
                        ? t("detail.video")
                        : slide.kind === "image" && slide.swatchName
                          ? slide.swatchName
                          : t("detail.photo", { index: index + 1 })
                    }
                    onClick={() => onSelectSlide(index)}
                    className={cn(
                      "relative aspect-square cursor-pointer overflow-hidden transition-opacity duration-200",
                      isActive
                        ? "ring-2 ring-(--primary-color) ring-offset-1 ring-offset-(--bg-card)"
                        : "opacity-80 hover:opacity-100",
                    )}
                  >
                    {slide.kind === "video" ? (
                      <span className="grid size-full place-items-center bg-(--bg-inverse) text-white">
                        <PlayCircle size={18} strokeWidth={1.5} />
                      </span>
                    ) : (
                      <>
                        <FabricCover
                          material={material}
                          src={slide.kind === "image" ? slide.src : undefined}
                          sizes="74px"
                          className="size-full"
                        />
                        {slide.kind === "image" && slide.swatchName ? (
                          <>
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-linear-to-t from-black/58 via-black/20 to-transparent"
                            />
                            <span className="pointer-events-none absolute inset-x-1 bottom-1 z-10 block truncate text-left text-[10px] font-medium leading-tight text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.75)]">
                              {slide.swatchName}
                            </span>
                          </>
                        ) : null}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Thanh tỷ lệ thành phần sợi ngay dưới dải ảnh nhỏ */}
        {composition.length > 0 ? (
          <div aria-label={t("detail.composition")}>
            <div className="flex h-1.5 w-full overflow-hidden bg-(--bg-secondary)" aria-hidden="true">
              {composition.map((item, index) => (
                <span
                  key={item.fiber}
                  className={COMPOSITION_TONES[index % COMPOSITION_TONES.length]}
                  style={{ width: `${item.percent}%` }}
                />
              ))}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              {composition.map((item, index) => (
                <li key={item.fiber} className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn("size-2", COMPOSITION_TONES[index % COMPOSITION_TONES.length])}
                  />
                  <span className="text-(--text-main)">{t(`fiber.${item.fiber}`)}</span>
                  <span className="tabular-nums text-(--text-light)">{item.percent}%</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Cột phải: mô tả + xuất xứ → thanh đo → biểu tượng bảo quản → các bước ngang trái-phải */}
      <div className="flex flex-col gap-5">
        {material.description || material.origin ? (
          <div className="space-y-2 border-b border-(--border) pb-4">
            {material.description ? (
              <p className="text-[13.5px] leading-6 text-(--text-main)">{material.description}</p>
            ) : null}
            {material.origin ? (
              <p className="flex items-start gap-2 text-[13px] leading-5 text-(--text-light)">
                <MapPin
                  size={14}
                  strokeWidth={1.6}
                  className="mt-0.5 shrink-0 text-(--primary-ink)"
                  aria-hidden="true"
                />
                <span>{material.origin}</span>
              </p>
            ) : null}
          </div>
        ) : null}

        {swatchesWithoutImage.length > 0 ? (
          <ul aria-label={t("detail.colors")} className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
            {swatchesWithoutImage.map((swatch) => (
              <li key={swatch.id} className="inline-flex items-center gap-1.5 text-(--text-main)">
                {swatch.hex ? (
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.18)]"
                    style={{ backgroundColor: swatch.hex }}
                  />
                ) : null}
                <span>{swatch.name}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <MetricScale material={material} />

        {material.careCodes.length > 0 ? (
          <ul aria-label={t("detail.care")} className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-2">
            {material.careCodes.map((code) => {
              const Icon = CARE_ICONS[code];
              return (
                <li key={code} className="inline-flex items-center gap-2 text-[13px] text-(--text-main)">
                  <Icon size={14} strokeWidth={1.6} className="shrink-0 text-(--primary-ink)" aria-hidden="true" />
                  <span>{t(`care.${code}`)}</span>
                </li>
              );
            })}
          </ul>
        ) : null}

        {/* Các bước dệt / hoàn thiện: nằm gọn trong cột phải, dàn ngang từ trái sang phải */}
        {material.processSteps.length > 0 ? (
          <ol
            aria-label={t("detail.process")}
            className="grid grid-cols-1 gap-4 pt-4 sm:auto-cols-fr sm:grid-flow-col sm:gap-5"
          >
            {material.processSteps.map((step, index) => {
              const isLast = index === material.processSteps.length - 1;
              return (
                <li key={index} className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-semibold tabular-nums tracking-[0.08em] text-(--primary-ink)">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {!isLast ? (
                      <span aria-hidden="true" className="hidden h-px flex-1 bg-(--border) sm:block" />
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-[13px] font-medium leading-snug text-(--text-main)">{step.title}</p>
                  {step.detail ? (
                    <p className="mt-0.5 text-[12.5px] leading-5 text-(--text-light)">{step.detail}</p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}
      </div>
    </div>
  );
}

interface FabricDetailDialogProps {
  material: FabricMaterial | null;
  initialSwatchId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Gọi sau khi hiệu ứng đóng xong — nơi an toàn bỏ chọn chất liệu */
  onClosed?: () => void;
}

/** Khung hộp thoại (tách inner để key theo mã vải + màu đầu tự reset slide khi đổi chất liệu) */
function FabricDetailDialogInner({
  material,
  initialSwatchId,
  open,
  onOpenChange,
  onClosed,
}: {
  material: FabricMaterial;
  initialSwatchId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClosed?: () => void;
}) {
  const t = useTranslations("FabricsPage");
  const swatches = resolveMaterialSwatches(material);
  const slides = buildSlides(material, swatches);

  const initialSlideIndex = (() => {
    if (!initialSwatchId) return 0;
    const swatch = swatches.find((item) => item.id === initialSwatchId);
    if (!swatch?.image) return 0;
    const found = slides.findIndex((slide) => slide.kind === "image" && slide.src === swatch.image);
    return found >= 0 ? found : 0;
  })();

  const [activeSlideIndex, setActiveSlideIndex] = useState(initialSlideIndex);
  const currentSlide = slides[Math.min(activeSlideIndex, slides.length - 1)];
  const activeColorName = currentSlide.kind === "image" ? currentSlide.swatchName : undefined;

  const contactHref = buildFabricHandoffHref("/contact", material, activeColorName);
  const customHref = buildFabricHandoffHref("/custom", material, activeColorName);

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      onClosed={onClosed}
      size="xl"
      className="sm:max-h-[calc(100svh-6rem)] sm:w-[min(1020px,calc(100vw-3rem))]"
      icon={null}
      title={
        <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span>{material.name}</span>
          <span aria-hidden="true" className="text-(--text-light)/50">
            ·
          </span>
          <span className="font-(family-name:--font-lora) text-xs font-medium uppercase tracking-[1.4px] text-(--text-light)">
            {material.code}
          </span>
        </span>
      }
      description={
        material.widthCm || material.seasons.length > 0 ? (
          <span className="mt-0.5 inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
            {material.widthCm ? (
              <span className="inline-flex items-center gap-1.5 text-(--text-light)">
                <Ruler size={13} strokeWidth={1.6} aria-hidden="true" />
                {t("detail.width", { cm: material.widthCm })}
              </span>
            ) : null}

            {material.widthCm && material.seasons.length > 0 ? (
              <span aria-hidden="true" className="text-(--text-light)/45">
                ·
              </span>
            ) : null}

            {material.seasons.length > 0 ? (
              <span className="inline-flex items-center gap-2" aria-label={t("detail.seasons")}>
                {material.seasons.map((season) => {
                  const Icon = SEASON_ICONS[season];
                  const label = t(`season.${season}`);
                  return (
                    <AppTooltip key={season} content={label} side="bottom">
                      <span
                        tabIndex={0}
                        aria-label={label}
                        className="inline-flex cursor-default items-center text-(--primary-ink) outline-none focus-visible:ring-2 focus-visible:ring-(--ring)"
                      >
                        <Icon size={14} strokeWidth={1.65} aria-hidden="true" />
                      </span>
                    </AppTooltip>
                  );
                })}
              </span>
            ) : null}
          </span>
        ) : undefined
      }
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
          <ActionLink href={contactHref} variant="cancel">
            {t("detail.askSample")}
          </ActionLink>
          <ActionLink href={customHref} variant="confirm">
            {t("detail.tailor")}
          </ActionLink>
        </div>
      }
    >
      <FabricDetailBody
        material={material}
        swatches={swatches}
        slides={slides}
        activeSlideIndex={activeSlideIndex}
        onSelectSlide={setActiveSlideIndex}
      />
    </AppDialog>
  );
}

/** Hộp thoại chi tiết chất liệu: gọn vừa màn hình, truyền ngữ cảnh vải sang Liên hệ & May đo */
export function FabricDetailDialog({
  material,
  initialSwatchId,
  open,
  onOpenChange,
  onClosed,
}: FabricDetailDialogProps) {
  if (!material) return null;

  return (
    <FabricDetailDialogInner
      key={`${material.code}:${initialSwatchId ?? ""}`}
      material={material}
      initialSwatchId={initialSwatchId}
      open={open}
      onOpenChange={onOpenChange}
      onClosed={onClosed}
    />
  );
}

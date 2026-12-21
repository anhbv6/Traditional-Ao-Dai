"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Copy, ImageOff, Palette, Video } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useNotify } from "@/hooks/useNotify";
import { AdminTooltip } from "@/features/admin/core/ui";
import { MaterialSwatch } from "../shared/MaterialSwatch";

const CONTROL_CLASS =
  "grid size-8 cursor-pointer place-items-center rounded-full bg-white/95 text-[#3F3F46] shadow-sm transition-colors hover:bg-white hover:text-[#09090B] focus-visible:outline-2 focus-visible:outline-[#18181B] disabled:cursor-not-allowed disabled:opacity-50";
const FRAME_CLASS = "h-52 sm:h-56 xl:h-[clamp(8rem,calc(100dvh_-_37rem),14rem)]";

export interface MaterialPreviewSlide {
  src: string;
  label?: string;
  hex?: string;
}

function PreviewImage({ src }: { src: string }) {
  const t = useTranslations("AdminPage.materials.media");
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const checkCachedImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) setStatus(image.naturalWidth > 0 ? "loaded" : "error");
  }, []);

  return (
    <div className="relative size-full overflow-hidden bg-[#F4F4F5]" aria-busy={status === "loading"}>
      {status !== "loaded" && (
        <div className={cn("absolute inset-2 rounded-lg bg-[#E4E4E7]", status === "loading" && "animate-pulse")} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- URL ảnh mẫu màu vải do admin tải lên */}
      <img
        ref={checkCachedImage}
        src={src}
        alt=""
        draggable={false}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
        className={cn("absolute inset-0 size-full object-cover object-center", status !== "loaded" && "opacity-0")}
      />
      {status === "error" && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-xs font-medium text-[#71717A]">
          <ImageOff size={22} aria-hidden />
          {t("imageError")}
        </div>
      )}
    </div>
  );
}

/** Hiển thị slide trượt các ảnh mẫu vải theo từng màu đã tải lên ở bảng màu. */
export function MaterialPreviewGallery({
  slides,
  code,
  onOpenVideo,
  disabled,
}: {
  slides: MaterialPreviewSlide[];
  code: string;
  onOpenVideo: () => void;
  disabled: boolean;
}) {
  const t = useTranslations("AdminPage.materials.media");
  const tMaterial = useTranslations("AdminPage.materials");
  const notify = useNotify();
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

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      notify.success(t("codeCopied"));
    } catch {
      notify.error(t("copyFailed"));
    }
  };

  return (
    <div role="region" aria-label={t("preview")} className={cn("relative w-full overflow-hidden", FRAME_CLASS)}>
      {slides.length === 0 ? (
        <MaterialSwatch src={null} className="size-full">
          <div className="flex size-full flex-col items-center justify-center gap-1.5 px-6 text-center">
            <span className="grid size-9 place-items-center rounded-full bg-white/90 text-[#71717A] shadow-2xs">
              <Palette size={16} aria-hidden />
            </span>
            <p className="max-w-[220px] text-xs leading-relaxed text-[#71717A]">
              {t("emptyColorPhotos")}
            </p>
          </div>
        </MaterialSwatch>
      ) : (
        <div ref={viewportRef} className={cn("size-full overflow-hidden", canSlide && "cursor-grab active:cursor-grabbing")}>
          <div className="flex h-full touch-pan-y select-none">
            {slides.map((slide, index) => (
              <div
                key={`${slide.src}-${index}`}
                className="relative h-full min-w-0 flex-[0_0_100%]"
                role="group"
                aria-label={t("slide", { index: index + 1, total: slides.length })}
              >
                <MaterialSwatch src={null} className="size-full">
                  <PreviewImage src={slide.src} />
                </MaterialSwatch>
                {slide.label && (
                  <div className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex max-w-[70%] items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-2xs font-medium text-white backdrop-blur-xs">
                    {slide.hex && (
                      <span
                        className="size-2.5 shrink-0 rounded-full border border-white/40"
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

      <div className="absolute left-2.5 top-2.5 max-w-[calc(100%_-_5rem)]">
        <AdminTooltip content={t("copyCode", { code })}>
          <button
            type="button"
            aria-label={t("copyCode", { code })}
            onClick={copyCode}
            className="flex max-w-full cursor-pointer items-center gap-1.5 rounded-md bg-white/90 px-2 py-1 font-mono text-2xs font-semibold text-[#09090B] shadow-2xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#18181B]"
          >
            <span className="truncate">{code}</span>
            <Copy size={12} className="shrink-0 text-[#71717A]" aria-hidden />
          </button>
        </AdminTooltip>
      </div>

      <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
        <AdminTooltip content={tMaterial("field.videoUrl")}>
          <button
            type="button"
            aria-label={tMaterial("field.videoUrl")}
            disabled={disabled}
            onClick={onOpenVideo}
            className={CONTROL_CLASS}
          >
            <Video size={15} aria-hidden />
          </button>
        </AdminTooltip>
      </div>

      {canSlide && (
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/35 px-2 py-1 backdrop-blur-xs">
          {slides.map((slide, index) => (
            <button
              key={`${slide.src}-${index}`}
              type="button"
              aria-label={t("slide", { index: index + 1, total: slides.length })}
              aria-current={index === selected ? "true" : undefined}
              onClick={() => carousel?.scrollTo(index)}
              className="grid size-4 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className={cn("size-1.5 rounded-full transition-colors", index === selected ? "bg-white" : "bg-white/50")} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

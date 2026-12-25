"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Copy, ImageOff, ImagePlus, Images } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useNotify } from "@/hooks/useNotify";
import { AdminTooltip } from "@/features/admin/core/ui";

const CONTROL_CLASS =
  "relative grid size-8 cursor-pointer place-items-center rounded-full bg-white/95 text-[#3F3F46] shadow-sm transition-colors hover:bg-white hover:text-[#09090B] focus-visible:outline-2 focus-visible:outline-[#18181B] disabled:cursor-not-allowed disabled:opacity-50";
const FRAME_CLASS = "h-48 sm:h-52 xl:h-[clamp(7.5rem,calc(100dvh_-_36rem),13rem)]";

function PreviewImage({ src }: { src: string }) {
  const t = useTranslations("AdminPage.products.previewGallery");
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const checkCachedImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) setStatus(image.naturalWidth > 0 ? "loaded" : "error");
  }, []);

  return (
    <div className="relative size-full overflow-hidden bg-[#F4F4F5]" aria-busy={status === "loading"}>
      {status !== "loaded" && (
        <div className={cn("absolute inset-2 rounded-lg bg-[#E4E4E7]", status === "loading" && "animate-pulse")} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- ảnh sản phẩm từ Cloudinary hoặc URL blob xem trước */}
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
        <div
          role="status"
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-xs font-medium text-[#71717A]"
        >
          <ImageOff size={22} aria-hidden />
          {t("imageError")}
        </div>
      )}
    </div>
  );
}

/**
 * Thẻ ảnh đầu khối Preview sản phẩm (dựa theo `MaterialPreviewGallery`):
 * - Slide Embla qua ảnh đại diện và toàn bộ góc chụp chi tiết.
 * - Góc trên trái: mã sản phẩm kèm nút sao chép (thay thế ô input mã đã bỏ khỏi form).
 * - Góc trên phải (và bấm vào khung trống): mở dialog tải ảnh đại diện & góc chụp chi tiết.
 */
export function ProductPreviewGallery({
  images,
  code,
  onOpenImages,
  disabled,
}: {
  images: string[];
  code: string;
  onOpenImages: () => void;
  disabled: boolean;
}) {
  const t = useTranslations("AdminPage.products.previewGallery");
  const notify = useNotify();
  const canSlide = images.length > 1;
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
    <div role="region" aria-label={t("region")} className={cn("relative w-full overflow-hidden bg-[#F4F4F5]", FRAME_CLASS)}>
      {images.length === 0 ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onOpenImages}
          className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 px-6 text-center transition-colors hover:bg-[#EFEFF2] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="grid size-10 place-items-center rounded-full bg-white text-[#52525B] shadow-2xs">
            <ImagePlus size={18} aria-hidden />
          </span>
          <span className="max-w-[230px] text-xs leading-relaxed text-[#71717A]">{t("emptyPhotos")}</span>
        </button>
      ) : (
        <div
          ref={viewportRef}
          className={cn("size-full overflow-hidden", canSlide && "cursor-grab active:cursor-grabbing")}
        >
          <div className="flex h-full touch-pan-y select-none">
            {images.map((src, index) => (
              <div
                key={`${src}-${index}`}
                className="relative h-full min-w-0 flex-[0_0_100%]"
                role="group"
                aria-label={t("slide", { index: index + 1, total: images.length })}
              >
                <PreviewImage src={src} />
                <div className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center rounded-full bg-black/55 px-2.5 py-1 text-2xs font-medium text-white backdrop-blur-xs">
                  {index === 0 ? t("coverBadge") : t("detailBadge", { index: index + 1, total: images.length })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Góc trên trái: mã sản phẩm + copy nhanh */}
      <div className="absolute left-2.5 top-2.5 max-w-[calc(100%_-_5rem)]">
        <AdminTooltip content={t("copyCode", { code })}>
          <button
            type="button"
            aria-label={t("copyCode", { code })}
            onClick={() => void copyCode()}
            className="flex max-w-full cursor-pointer items-center gap-1.5 rounded-md bg-white/95 px-2 py-1 font-mono text-2xs font-semibold text-[#09090B] shadow-2xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#18181B]"
          >
            <span className="truncate">{code}</span>
            <Copy size={12} className="shrink-0 text-[#71717A]" aria-hidden />
          </button>
        </AdminTooltip>
      </div>

      {/* Góc trên phải: mở dialog tải ảnh đại diện + ảnh chi tiết & góc chụp */}
      <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
        <AdminTooltip content={t("managePhotos")}>
          <button
            type="button"
            aria-label={t("managePhotos")}
            disabled={disabled}
            onClick={onOpenImages}
            className={CONTROL_CLASS}
          >
            {images.length > 0 ? <Images size={15} aria-hidden /> : <ImagePlus size={15} aria-hidden />}
            {images.length > 0 && (
              <span className="absolute -bottom-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#18181B] px-1 font-mono text-[10px] font-semibold tabular-nums text-white ring-2 ring-white">
                {images.length}
              </span>
            )}
          </button>
        </AdminTooltip>
      </div>

      {canSlide && (
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/35 px-2 py-1 backdrop-blur-xs">
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              aria-label={t("slide", { index: index + 1, total: images.length })}
              aria-current={index === selected ? "true" : undefined}
              onClick={() => carousel?.scrollTo(index)}
              className="grid size-4 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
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
    </div>
  );
}

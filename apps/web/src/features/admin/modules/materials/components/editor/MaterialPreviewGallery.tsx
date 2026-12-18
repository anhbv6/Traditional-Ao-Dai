"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { Copy, ImageOff, ImagePlus, Loader2, Trash2, Video } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminImageSlot,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { MAX_CLOSEUP_IMAGES } from "../../utils/materialMeta";
import { MaterialSwatch } from "../shared/MaterialSwatch";

const CONTROL_CLASS = "grid size-8 cursor-pointer place-items-center rounded-full bg-white/95 text-[#3F3F46] shadow-sm transition-colors hover:bg-white hover:text-[#09090B] focus-visible:outline-2 focus-visible:outline-[#18181B] disabled:cursor-not-allowed disabled:opacity-50";
const FRAME_CLASS = "h-52 sm:h-56 xl:h-[clamp(8rem,calc(100dvh_-_37rem),14rem)]";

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
      {/* eslint-disable-next-line @next/next/no-img-element -- URL ảnh do admin tải lên */}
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

/** Hiển thị ảnh mẫu vải và hỗ trợ kéo qua các ảnh cận trong bản chỉnh sửa hiện tại. */
export function MaterialPreviewGallery({
  images,
  code,
  onAddImages,
  onRemoveImage,
  onOpenVideo,
  isUploading,
  disabled,
}: {
  images: string[];
  code: string;
  onAddImages: () => void;
  onRemoveImage: (index: number) => void;
  onOpenVideo: () => void;
  isUploading: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("AdminPage.materials.media");
  const tMaterial = useTranslations("AdminPage.materials");
  const notify = useNotify();
  const [removeIndex, setRemoveIndex] = useState<number | null>(null);
  const canSlide = images.length > 1;
  const [viewportRef, carousel] = useEmblaCarousel({ align: "start", watchDrag: canSlide });
  const subscribe = useCallback((listener: () => void) => {
    carousel?.on("select", listener).on("reInit", listener);
    return () => { carousel?.off("select", listener).off("reInit", listener); };
  }, [carousel]);
  const getSnapshot = useCallback(() => carousel?.selectedScrollSnap() ?? 0, [carousel]);
  const selected = useSyncExternalStore(subscribe, getSnapshot, () => 0);
  const room = Math.max(0, MAX_CLOSEUP_IMAGES - images.length);
  const uploadLabel = room > 0 ? t("add", { count: room }) : t("limitReached", { count: MAX_CLOSEUP_IMAGES });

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
      {images.length === 0 ? (
        <MaterialSwatch src={null} className="size-full">
          <AdminImageSlot
            value=""
            onOpenPicker={onAddImages}
            uploading={isUploading}
            disabled={disabled}
            frameless
            placeholderText={uploadLabel}
            uploadingText={t("uploading")}
            aspectClass="h-full"
            className="h-full"
          />
        </MaterialSwatch>
      ) : (
        <div ref={viewportRef} className={cn("size-full overflow-hidden", canSlide && "cursor-grab active:cursor-grabbing")}>
          <div className="flex h-full touch-pan-y select-none">
            {images.map((src, index) => (
              <div key={src} className="h-full min-w-0 flex-[0_0_100%]" role="group" aria-label={t("slide", { index: index + 1, total: images.length })}>
                <MaterialSwatch src={null} className="size-full">
                  <PreviewImage src={src} />
                </MaterialSwatch>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="absolute left-2.5 top-2.5 max-w-[calc(100%_-_9rem)]">
        <AdminTooltip content={t("copyCode", { code })}>
          <button type="button" aria-label={t("copyCode", { code })} onClick={copyCode} className="flex max-w-full cursor-pointer items-center gap-1.5 rounded-md bg-white/90 px-2 py-1 font-mono text-2xs font-semibold text-[#09090B] shadow-2xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#18181B]">
            <span className="truncate">{code}</span>
            <Copy size={12} className="shrink-0 text-[#71717A]" aria-hidden />
          </button>
        </AdminTooltip>
      </div>

      <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
        <AdminTooltip content={tMaterial("field.videoUrl")}>
          <button type="button" aria-label={tMaterial("field.videoUrl")} disabled={disabled} onClick={onOpenVideo} className={CONTROL_CLASS}>
            <Video size={15} aria-hidden />
          </button>
        </AdminTooltip>
        {images.length > 0 && (
          <>
            <AdminTooltip content={t("remove")}>
              <button type="button" aria-label={t("remove")} disabled={disabled} onClick={() => setRemoveIndex(Math.min(selected, images.length - 1))} className={cn(CONTROL_CLASS, "hover:text-rose-600")}>
                <Trash2 size={15} aria-hidden />
              </button>
            </AdminTooltip>
            <AdminTooltip content={uploadLabel}>
              <button type="button" aria-label={isUploading ? t("uploading") : uploadLabel} disabled={disabled || room === 0} onClick={onAddImages} className={cn(CONTROL_CLASS, isUploading && "disabled:cursor-wait")}>
                {isUploading ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <ImagePlus size={15} aria-hidden />}
              </button>
            </AdminTooltip>
          </>
        )}
      </div>

      {canSlide && (
        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/25 px-2 py-1">
          {images.map((src, index) => (
            <button
              key={src}
              type="button"
              aria-label={t("slide", { index: index + 1, total: images.length })}
              aria-current={index === selected ? "true" : undefined}
              onClick={() => carousel?.scrollTo(index)}
              className="grid size-4 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className={cn("size-1.5 rounded-full transition-colors", index === selected ? "bg-white" : "bg-white/50")} />
            </button>
          ))}
        </div>
      )}
      {removeIndex !== null && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && setRemoveIndex(null)}
          icon={Trash2}
          tone="danger"
          title={t("confirmRemoveTitle")}
          description={t("confirmRemoveDescription")}
          size="sm"
          footer={
            <>
              <button type="button" onClick={() => setRemoveIndex(null)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>{tMaterial("cancel")}</button>
              <button type="button" disabled={disabled} onClick={() => { onRemoveImage(removeIndex); setRemoveIndex(null); }} className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}>{t("remove")}</button>
            </>
          }
        >
          {null}
        </AdminDialog>
      )}
    </div>
  );
}

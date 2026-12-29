"use client";

import { useCallback, useRef, useState, type ChangeEvent } from "react";
import { Check, Copy, ImageOff, ImagePlus, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { AdminTooltip } from "@/features/admin/core/ui";

const CONTROL_CLASS =
  "relative grid size-8 cursor-pointer place-items-center rounded-full bg-white/95 text-[#3F3F46] shadow-sm transition-colors hover:bg-white hover:text-[#09090B] focus-visible:outline-2 focus-visible:outline-[#18181B] disabled:cursor-not-allowed disabled:opacity-50";
const FRAME_CLASS = "h-48 sm:h-52 xl:h-[clamp(7.5rem,calc(100dvh_-_36rem),13rem)]";

function PreviewImage({ src }: { src: string }) {
  const t = useTranslations("AdminPage.cms.editor");
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const checkCachedImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) setStatus(image.naturalWidth > 0 ? "loaded" : "error");
  }, []);

  return (
    <div className="relative size-full overflow-hidden bg-[#F4F4F5]" aria-busy={status === "loading"}>
      {status !== "loaded" && (
        <div className={cn("absolute inset-2 rounded-lg bg-[#E4E4E7]", status === "loading" && "animate-pulse")} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- ảnh bìa bài viết từ Cloudinary hoặc URL tùy ý */}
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
          {t("coverError")}
        </div>
      )}
    </div>
  );
}

/**
 * Thẻ ảnh bìa đầu khối Preview bài viết (đồng bộ kiểu `ProductPreviewGallery`, chỉ 1 ảnh bìa):
 * - Góc trên trái: đường dẫn bài viết `/news/<slug>` kèm nút sao chép nhanh.
 * - Góc trên phải: nút tải / đổi ảnh bìa và nút bỏ ảnh bìa (ẩn khi bài đang đăng).
 */
export function ArticlePreviewCover({
  thumbnail,
  slug,
  uploading,
  disabled,
  canRemove,
  onSelectFile,
  onRemove,
}: {
  thumbnail: string | null;
  slug: string;
  uploading: boolean;
  disabled: boolean;
  canRemove: boolean;
  onSelectFile: (file: File) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("AdminPage.cms.editor");
  const notify = useNotify();
  const fileRef = useRef<HTMLInputElement>(null);
  const [copiedSlug, setCopiedSlug] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const linkPath = slug ? `/news/${slug}` : "";

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    onSelectFile(file);
  };

  const copySlug = async () => {
    if (!linkPath) return;
    try {
      await navigator.clipboard.writeText(linkPath);
      setCopiedSlug(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedSlug(false), 1500);
      notify.success(t("slugCopied"));
    } catch {
      notify.error("COPY_FAILED");
    }
  };

  return (
    <div role="region" aria-label={t("sections.cover")} className={cn("relative w-full overflow-hidden bg-[#F4F4F5]", FRAME_CLASS)}>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

      {thumbnail ? (
        <div className="relative size-full">
          <PreviewImage key={thumbnail} src={thumbnail} />
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/35 text-white backdrop-blur-[1px]">
              <Loader2 size={22} className="animate-spin" aria-hidden />
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileRef.current?.click()}
          className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 px-6 text-center transition-colors hover:bg-[#EFEFF2] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="grid size-10 place-items-center rounded-full bg-white text-[#52525B] shadow-2xs">
            {uploading ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <ImagePlus size={18} aria-hidden />}
          </span>
          <span className="max-w-[230px] text-xs leading-relaxed text-[#71717A]">
            {uploading ? t("uploading") : t("uploadCover")}
          </span>
        </button>
      )}

      {/* Góc trên trái: đường dẫn bài viết + sao chép nhanh */}
      {linkPath && (
        <div className="absolute left-2.5 top-2.5 max-w-[calc(100%_-_6.5rem)]">
          <AdminTooltip content={copiedSlug ? t("slugCopied") : t("copySlug")}>
            <button
              type="button"
              aria-label={t("copySlug")}
              onClick={() => void copySlug()}
              className="flex max-w-full cursor-pointer items-center gap-1.5 rounded-md bg-white/95 px-2 py-1 font-mono text-2xs font-semibold text-[#09090B] shadow-2xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#18181B]"
            >
              <span className="truncate">{linkPath}</span>
              {copiedSlug ? (
                <Check size={12} className="shrink-0 text-emerald-600" aria-hidden />
              ) : (
                <Copy size={12} className="shrink-0 text-[#71717A]" aria-hidden />
              )}
            </button>
          </AdminTooltip>
        </div>
      )}

      {/* Góc trên phải: tải / thay ảnh bìa + xóa ảnh bìa */}
      <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
        <AdminTooltip content={thumbnail ? t("replaceCover") : t("uploadCover")}>
          <button
            type="button"
            aria-label={thumbnail ? t("replaceCover") : t("uploadCover")}
            disabled={disabled || uploading}
            onClick={() => fileRef.current?.click()}
            className={CONTROL_CLASS}
          >
            {uploading ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <ImagePlus size={15} aria-hidden />}
          </button>
        </AdminTooltip>
        {thumbnail && canRemove && (
          <AdminTooltip content={t("removeCover")}>
            <button
              type="button"
              aria-label={t("removeCover")}
              disabled={disabled || uploading}
              onClick={onRemove}
              className={CONTROL_CLASS}
            >
              <X size={15} aria-hidden />
            </button>
          </AdminTooltip>
        )}
      </div>
    </div>
  );
}

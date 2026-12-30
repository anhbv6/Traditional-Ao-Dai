"use client";

import { useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type UploadFolder } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { compressClientImage, uploadImageApi } from "@/features/upload";
import { AdminMediaGroup } from "./AdminImageSlot";

export interface AdminImageGalleryProps {
  /** Tiêu đề nhóm bộ ảnh (VD: "Ảnh lookbook", "Ảnh chi tiết") */
  title: string;
  value: string[];
  onChange: (urls: string[]) => void;
  /** Số ảnh tối đa cho phép */
  maxImages?: number;
  /** Tỉ lệ từng ô ảnh (mặc định 3:4) */
  aspectClass?: string;
  /** Thư mục tải lên Cloudinary (mặc định "general") */
  folder?: UploadFolder;
  /** Hàm nén / kiểm tra ảnh tùy chọn trước khi tải lên */
  prepareFile?: (file: File) => Promise<{ success: true; file: File } | { success: false; error: string }>;
  /** Nhãn tùy chọn trên ô thêm ảnh */
  addLabel?: string;
  /** Huy hiệu góc trên trái mỗi ảnh */
  renderItemBadge?: (url: string, index: number) => ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * Thư viện nhiều ảnh dùng chung cho khu vực Admin (lookbook bộ sưu tập, album chi tiết, CMS…):
 * - Hỗ trợ chọn nhiều tệp cùng lúc và kéo-thả trực tiếp vào vùng ảnh.
 * - Sắp xếp thứ tự trái / phải và gỡ từng ảnh ngay trên ô.
 * - Đồng bộ thiết kế viền nét đứt, bo góc và bộ nén WebP với `AdminImageSlot`.
 */
export function AdminImageGallery({
  title,
  value,
  onChange,
  maxImages = 20,
  aspectClass = "aspect-[3/4]",
  folder = "general",
  prepareFile,
  addLabel,
  renderItemBadge,
  disabled = false,
  className,
}: AdminImageGalleryProps) {
  const t = useTranslations("AdminPage.imageSlot");
  const notify = useNotify();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const canAddMore = value.length < maxImages && !disabled;

  const uploadFiles = async (rawFiles: File[]) => {
    const remaining = maxImages - value.length;
    const files = rawFiles.slice(0, Math.max(0, remaining));
    if (files.length === 0) return;

    setIsUploading(true);
    const urls: string[] = [];
    try {
      for (const file of files) {
        const prepared = prepareFile ? await prepareFile(file) : await compressClientImage(file);
        if (!prepared.success) {
          notify.error(prepared.error, "IMAGE_UPLOAD_FAILED");
          continue;
        }
        const res = await uploadImageApi(prepared.file, folder);
        urls.push(res.data.url);
      }
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setIsUploading(false);
    }

    if (urls.length > 0) onChange([...value, ...urls]);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length > 0) void uploadFiles(files);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canAddMore || isUploading) return;
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!canAddMore || isUploading) return;
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) void uploadFiles(files);
  };

  const move = (index: number, delta: number) => {
    const next = [...value];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(index + delta, 0, item);
    onChange(next);
  };

  return (
    <AdminMediaGroup
      title={title}
      ratio={t("galleryCount", { count: value.length, max: maxImages })}
      className={className}
    >
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2.5 rounded-xl transition-colors",
          isDragging && "bg-[#FAFAFA] ring-2 ring-[#18181B]/15 ring-offset-4"
        )}
      >
        {value.map((url, index) => (
          <div
            key={`${url}-${index}`}
            className={cn(
              "group relative overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]",
              aspectClass
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh từ URL tùy ý (Cloudinary / blob xem trước), không tối ưu bằng next/image */}
            <img src={url} alt="" className="size-full object-cover" />

            {renderItemBadge ? (
              <div className="pointer-events-none absolute left-1.5 top-1.5 z-10">{renderItemBadge(url, index)}</div>
            ) : (
              <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-2xs font-medium tabular-nums text-white opacity-0 transition-opacity group-hover:opacity-100">
                {index + 1}
              </span>
            )}

            {!disabled && (
              <>
                <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <button
                    type="button"
                    aria-label={t("moveLeft")}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    className="grid size-6 cursor-pointer place-items-center rounded-md bg-white/95 text-[#3F3F46] shadow-2xs transition-colors hover:bg-white hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowLeft size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label={t("moveRight")}
                    disabled={index === value.length - 1}
                    onClick={() => move(index, 1)}
                    className="grid size-6 cursor-pointer place-items-center rounded-md bg-white/95 text-[#3F3F46] shadow-2xs transition-colors hover:bg-white hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowRight size={12} />
                  </button>
                </div>

                <button
                  type="button"
                  aria-label={t("remove")}
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                  className="absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full bg-white/95 text-[#3F3F46] shadow-2xs transition-colors hover:bg-white hover:text-rose-600"
                >
                  <X size={12} />
                </button>
              </>
            )}
          </div>
        ))}

        {canAddMore && (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#D4D4D8] bg-white px-2 text-center text-xs font-medium text-[#71717A] transition-colors hover:border-[#18181B] hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-wait",
              aspectClass
            )}
          >
            {isUploading ? <Loader2 size={18} className="animate-spin text-[#18181B]" /> : <ImagePlus size={18} />}
            <span>{isUploading ? t("uploading") : (addLabel ?? t("add"))}</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        disabled={disabled || isUploading}
        onChange={handleFileChange}
      />
    </AdminMediaGroup>
  );
}

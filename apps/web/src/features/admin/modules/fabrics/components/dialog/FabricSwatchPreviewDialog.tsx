"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { AdminDialog } from "@/features/admin/core/ui";

/** Dialog xem phóng to ảnh mẫu vải kế thừa từ chất liệu */
export function FabricSwatchPreviewDialog({
  imageUrl,
  onClose,
}: {
  imageUrl: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("AdminPage.fabrics");
  if (!imageUrl) return null;

  return (
    <AdminDialog
      open={Boolean(imageUrl)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={<span className="sr-only">{t("rollDialog.swatchPreviewTitle")}</span>}
      bare
      disableDivider
      size="sm"
      className="max-w-[340px] overflow-hidden rounded-2xl sm:max-w-[400px] [&>header]:hidden"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#F4F4F5]">
        {/* eslint-disable-next-line @next/next/no-img-element -- Preview ảnh mẫu vải phóng to */}
        <img src={imageUrl} alt="" className="size-full select-none object-cover" />

        <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
          <button
            type="button"
            title={t("rollDialog.close")}
            aria-label={t("rollDialog.close")}
            onClick={onClose}
            className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/60 text-white shadow-md backdrop-blur-xs transition-colors hover:bg-black/80 focus-visible:outline-none"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </AdminDialog>
  );
}

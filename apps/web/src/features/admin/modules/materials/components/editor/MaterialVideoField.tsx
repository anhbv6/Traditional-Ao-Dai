"use client";

import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { AdminTextField } from "@/features/admin/core/ui";

const DIRECT_VIDEO = /\.(mp4|webm|mov)(\?.*)?$/i;

/** Đường dẫn video và xem trước chuyển động của chất liệu. */
export function MaterialVideoField({
  videoUrl,
  onVideoUrlChange,
}: {
  videoUrl: string;
  onVideoUrlChange: (url: string) => void;
}) {
  const t = useTranslations("AdminPage.materials");

  return (
    <div className="space-y-3">
      <AdminTextField
        label={t("field.videoUrl")}
        value={videoUrl}
        onValueChange={(value) => onVideoUrlChange(value.trim())}
        placeholder={t("placeholders.videoUrl")}
      />
      {/^https?:\/\//i.test(videoUrl) && (
        <a href={videoUrl} target="_blank" rel="noreferrer" className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#52525B] hover:text-[#09090B]">
          <ExternalLink size={13} aria-hidden /> {t("media.openVideo")}
        </a>
      )}
      {/^https?:\/\//i.test(videoUrl) && DIRECT_VIDEO.test(videoUrl) && (
        <video src={videoUrl} muted loop playsInline controls className="aspect-video max-h-48 w-full rounded-xl bg-black object-cover" />
      )}
    </div>
  );
}

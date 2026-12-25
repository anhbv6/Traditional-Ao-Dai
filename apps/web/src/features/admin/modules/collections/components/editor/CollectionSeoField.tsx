"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  AdminTextArea,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { useSiteBrandName } from "@/components/providers/SiteBrandContext";
import { COLLECTION_TEXT_LIMITS } from "../../schemas/collections.schemas";

// Độ dài Google thường hiển thị trọn — vượt vẫn lưu được nhưng sẽ bị cắt trên kết quả tìm kiếm
const TITLE_SOFT_LIMIT = 60;
const DESCRIPTION_SOFT_LIMIT = 160;

export interface CollectionSeoDraft {
  seoTitle: string;
  seoTitleEn: string;
  seoDescription: string;
  seoDescriptionEn: string;
}

export interface CollectionSeoPreviewMeta {
  name: string;
  nameEn: string;
  tagline: string;
  taglineEn: string;
  description: string;
  descriptionEn: string;
}

function Counter({ length, limit }: { length: number; limit: number }) {
  return (
    <span className={cn("ml-auto font-normal tabular-nums", length > limit ? "text-amber-700" : "text-[#A1A1AA]")}>
      {length}/{limit}
    </span>
  );
}

/**
 * SEO hai ngôn ngữ kèm xem trước kết quả Google:
 * - Đường dẫn tự sinh theo mã trung lập (/{lang}/collections/{slug}), hiển thị trực tiếp kèm nút sao chép trong thẻ xem trước.
 * - Chuyển ngôn ngữ VI / EN đặt trực tiếp trong ô Tiêu đề SEO (đồng bộ với Thông tin chung & SeoDefaultDialog).
 */
export function CollectionSeoField({
  slug,
  values,
  previewMeta,
  lang,
  onLangChange,
  onChange,
}: {
  slug: string;
  values: CollectionSeoDraft;
  previewMeta: CollectionSeoPreviewMeta;
  lang: AdminContentLang;
  onLangChange: (lang: AdminContentLang) => void;
  onChange: (patch: Partial<CollectionSeoDraft>) => void;
}) {
  const t = useTranslations("AdminPage.collections.seo");
  const tCollections = useTranslations("AdminPage.collections");
  const tLang = useTranslations("AdminPage.langSuffix");
  const brandName = useSiteBrandName();
  const [copied, setCopied] = useState(false);

  const titleKey = lang === "vi" ? "seoTitle" : "seoTitleEn";
  const descriptionKey = lang === "vi" ? "seoDescription" : "seoDescriptionEn";
  const missingEn = !values.seoTitleEn.trim() && !values.seoDescriptionEn.trim();

  const title =
    values[titleKey] || (lang === "vi" ? previewMeta.name : previewMeta.nameEn || previewMeta.name) || "";
  const description =
    values[descriptionKey] ||
    (lang === "vi"
      ? previewMeta.tagline || previewMeta.description
      : previewMeta.taglineEn || previewMeta.descriptionEn || previewMeta.tagline || previewMeta.description) ||
    "";

  const path = `/${lang}/collections/${slug}`;

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(path);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Trình duyệt chặn clipboard khi không có quyền — bỏ qua êm
    }
  };

  return (
    <div className="space-y-4">
      <AdminTextField
        clearable
        value={values[titleKey]}
        onValueChange={(next) => onChange({ [titleKey]: next })}
        label={
          <>
            <span>{`${t("title")} ${tLang(lang)}`}</span>
            <Counter length={values[titleKey].length} limit={TITLE_SOFT_LIMIT} />
          </>
        }
        placeholder={t("titlePlaceholder")}
        maxLength={COLLECTION_TEXT_LIMITS.seoTitle}
        languageSelector={{
          value: lang,
          languages: ADMIN_CONTENT_LANGS,
          label: tCollections("editor.langTabs.label"),
          onChange: onLangChange,
          missing: missingEn ? { languages: ["en"], label: tCollections("editor.langTabs.untranslated") } : undefined,
        }}
      />

      <AdminTextArea
        value={values[descriptionKey]}
        onValueChange={(next) => onChange({ [descriptionKey]: next.slice(0, COLLECTION_TEXT_LIMITS.seoDescription) })}
        label={
          <>
            <span>{`${t("description")} ${tLang(lang)}`}</span>
            <Counter length={values[descriptionKey].length} limit={DESCRIPTION_SOFT_LIMIT} />
          </>
        }
        rows={3}
        placeholder={t("descriptionPlaceholder")}
        maxLength={COLLECTION_TEXT_LIMITS.seoDescription}
      />

      {/* Xem trước kết quả Google — nút sao chép đường dẫn gắn trực tiếp ngay dòng URL */}
      <div className="rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA] p-4">
        <p className="mb-3 text-xs font-medium text-[#71717A]">{t("googlePreview")}</p>
        <div className="font-[Arial,sans-serif]">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full border border-[#E4E4E7] bg-white">
              <Image src="/logo.png" alt="" width={20} height={20} className="size-5 object-contain" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium leading-4 text-[#09090B]">{brandName || "Thiên Canh"}</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <p className="min-w-0 truncate text-2xs text-[#71717A]">
                  tiemthiencanh.vn › {lang} › collections › {slug}
                </p>
                <AdminTooltip content={copied ? t("copiedUrl") : t("copyUrl")}>
                  <button
                    type="button"
                    onClick={() => void handleCopyPath()}
                    aria-label={t("copyUrl")}
                    className="grid size-5 shrink-0 cursor-pointer place-items-center rounded text-[#71717A] transition-colors hover:bg-[#E4E4E7]/70 hover:text-[#09090B]"
                  >
                    {copied ? (
                      <Check size={12} className="text-emerald-600" aria-hidden />
                    ) : (
                      <Copy size={12} aria-hidden />
                    )}
                  </button>
                </AdminTooltip>
              </div>
            </div>
          </div>
          <p className="mt-2 line-clamp-1 text-base font-medium leading-snug text-[#1a0dab]">
            {title || t("untitled")}
            {brandName ? ` | ${brandName}` : ""}
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#52525B]">
            {description || t("noDescription")}
          </p>
        </div>
      </div>
    </div>
  );
}

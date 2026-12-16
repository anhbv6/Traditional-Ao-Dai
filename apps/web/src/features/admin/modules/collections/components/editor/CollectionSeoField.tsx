"use client";

import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { AdminTextArea, AdminTextField, type AdminContentLang } from "@/features/admin/core/ui";
import { useSiteBrandName } from "@/components/providers/SiteBrandContext";
import { COLLECTION_TEXT_LIMITS } from "../../schemas/collections.schemas";

// Độ dài Google thường hiển thị trọn — vượt vẫn lưu được nhưng sẽ bị cắt trên kết quả tìm kiếm
const TITLE_SOFT_LIMIT = 60;
const DESCRIPTION_SOFT_LIMIT = 160;

export interface CollectionSeoDraft {
  slug: string;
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
 * SEO hai ngôn ngữ kèm xem trước kết quả Google; slug khóa lại sau khi công bố.
 * Ngôn ngữ do nơi chứa quyết định (AdminLangSwitch cạnh tiêu đề dialog SEO).
 */
export function CollectionSeoField({
  values,
  previewMeta,
  slugLocked,
  lang,
  onChange,
}: {
  values: CollectionSeoDraft;
  previewMeta: CollectionSeoPreviewMeta;
  slugLocked: boolean;
  lang: AdminContentLang;
  onChange: (patch: Partial<CollectionSeoDraft>) => void;
}) {
  const t = useTranslations("AdminPage.collections.seo");
  const tLang = useTranslations("AdminPage.langSuffix");
  const brandName = useSiteBrandName();
  const titleKey = lang === "vi" ? "seoTitle" : "seoTitleEn";
  const descriptionKey = lang === "vi" ? "seoDescription" : "seoDescriptionEn";

  const title =
    values[titleKey] || (lang === "vi" ? previewMeta.name : previewMeta.nameEn || previewMeta.name) || "";
  const description =
    values[descriptionKey] ||
    (lang === "vi"
      ? previewMeta.tagline || previewMeta.description
      : previewMeta.taglineEn || previewMeta.descriptionEn) ||
    "";

  return (
    <div className="space-y-4">
      <AdminTextField
        value={values.slug}
        onValueChange={(slug) => onChange({ slug })}
        disabled={slugLocked}
        label={t("slug")}
        hint={slugLocked ? t("lockedHint") : undefined}
        prefix={<span className="text-sm">/{lang}/bo-suu-tap/</span>}
        suffix={slugLocked ? <Lock size={13} className="text-[#A1A1AA]" aria-label={t("locked")} /> : undefined}
        inputClassName="pl-0"
        fieldClassName="gap-0"
      />

      <AdminTextField
        value={values[titleKey]}
        onValueChange={(next) => onChange({ [titleKey]: next })}
        label={
          <>
            {`${t("title")} ${tLang(lang)}`} <Counter length={values[titleKey].length} limit={TITLE_SOFT_LIMIT} />
          </>
        }
        placeholder={t("titlePlaceholder")}
        maxLength={COLLECTION_TEXT_LIMITS.seoTitle}
      />
      <AdminTextArea
        value={values[descriptionKey]}
        onValueChange={(next) => onChange({ [descriptionKey]: next.slice(0, COLLECTION_TEXT_LIMITS.seoDescription) })}
        label={
          <>
            {`${t("description")} ${tLang(lang)}`}{" "}
            <Counter length={values[descriptionKey].length} limit={DESCRIPTION_SOFT_LIMIT} />
          </>
        }
        rows={3}
        placeholder={t("descriptionPlaceholder")}
        maxLength={COLLECTION_TEXT_LIMITS.seoDescription}
      />

      <div className="rounded-lg border border-[#E4E4E7] bg-white p-4">
        <p className="mb-2 text-xs font-medium text-[#71717A]">{t("googlePreview")}</p>
        <p className="truncate text-xs text-[#3F3F46]">
          tiemthiencanh.vn › {lang} › bo-suu-tap › {values.slug}
        </p>
        <p className="mt-0.5 line-clamp-1 text-lg leading-snug text-[#1a0dab]">
          {title || t("untitled")}
          {brandName ? ` | ${brandName}` : ""}
        </p>
        <p className="mt-0.5 line-clamp-2 text-sm text-[#4d5156]">{description || t("noDescription")}</p>
      </div>
    </div>
  );
}

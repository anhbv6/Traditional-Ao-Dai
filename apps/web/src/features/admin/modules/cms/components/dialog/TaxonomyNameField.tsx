"use client";

import { useTranslations } from "next-intl";
import { ADMIN_CONTENT_LANGS, AdminTextField, type AdminContentLang } from "@/features/admin/core/ui";
import { ARTICLE_CATEGORY_LIMITS, FAQ_TOPIC_LIMITS } from "../../utils/cmsRules";

export function TaxonomyNameField({
  kind,
  lang,
  onLangChange,
  names,
  onValueChange,
  error,
}: {
  kind: "category" | "topic";
  lang: AdminContentLang;
  onLangChange: (lang: AdminContentLang) => void;
  names: Record<AdminContentLang, string>;
  onValueChange: (value: string) => void;
  error?: string;
}) {
  const t = useTranslations("AdminPage.cms");
  const isVietnamese = lang === "vi";
  const section = kind === "category" ? "categoryDialog" : "topicDialog";
  const missingLanguages = ADMIN_CONTENT_LANGS.filter((code) => !names[code].trim());

  return (
    <AdminTextField
      autoFocus
      clearable
      required={isVietnamese}
      label={t(isVietnamese ? `${section}.nameVi` : `${section}.nameEn`)}
      placeholder={t(isVietnamese ? `${section}.namePlaceholder` : `${section}.nameEnPlaceholder`)}
      value={names[lang]}
      maxLength={kind === "category" ? ARTICLE_CATEGORY_LIMITS.name : FAQ_TOPIC_LIMITS.name}
      onValueChange={onValueChange}
      error={isVietnamese ? error : undefined}
      languageSelector={{
        value: lang,
        languages: ADMIN_CONTENT_LANGS,
        label: t("lang"),
        onChange: onLangChange,
        missing: { languages: missingLanguages, label: t("missing") },
      }}
    />
  );
}

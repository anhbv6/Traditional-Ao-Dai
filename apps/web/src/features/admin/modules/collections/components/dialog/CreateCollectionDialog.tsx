"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createCollectionAction } from "../../actions/collections.actions";
import { COLLECTION_TEXT_LIMITS } from "../../schemas/collections.schemas";

interface CreateFormValues {
  name: string;
  nameEn: string;
  season: string;
  seasonEn: string;
  tagline: string;
  taglineEn: string;
}

const LANG_FIELDS = {
  vi: { name: "name", season: "season", tagline: "tagline" },
  en: { name: "nameEn", season: "seasonEn", tagline: "taglineEn" },
} as const satisfies Record<AdminContentLang, Record<string, keyof CreateFormValues>>;

/**
 * Tạo nhanh bộ sưu tập nháp (server tự cấp mã BST-0001 và đường dẫn trung lập bst-0001)
 * rồi chuyển sang màn chi tiết để tải ảnh, gắn sản phẩm và cấu hình nâng cao.
 */
export function CreateCollectionDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("AdminPage.collections");
  const tLang = useTranslations("AdminPage.langSuffix");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();

  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [values, setValues] = useState<CreateFormValues>({
    name: "",
    nameEn: "",
    season: "",
    seasonEn: "",
    tagline: "",
    taglineEn: "",
  });
  const [nameError, setNameError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fields = LANG_FIELDS[lang];
  const isEnglish = lang === "en";
  const set = (key: keyof CreateFormValues, value: string) => setValues((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError(true);
      if (isEnglish) setLang("vi");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await createCollectionAction(values);
      if (!res.success) {
        notify.error(res.error, "COLLECTION_CREATE_FAILED");
        return;
      }
      notify.success(t("create.success"));
      router.push(`/admin/catalog/collections/${res.data.id}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminDialog
      open={open}
      onOpenChange={(next) => {
        if (!isSubmitting) onOpenChange(next);
      }}
      title={t("create.title")}
      description={t("create.description")}
      size="md"
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button type="submit" disabled={isSubmitting} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {isSubmitting ? t("processing") : t("create.submit")}
          </button>
        </>
      }
    >
      <div key={lang} className="space-y-4">
        <AdminTextField
          autoFocus
          clearable
          required={!isEnglish}
          label={`${t("field.name")} ${tLang(lang)}`}
          value={values[fields.name]}
          onValueChange={(value) => {
            set(fields.name, value);
            if (!isEnglish) setNameError(false);
          }}
          maxLength={COLLECTION_TEXT_LIMITS.name}
          placeholder={t(`field.placeholders.${lang}.name`)}
          error={!isEnglish && nameError ? t("create.nameRequired") : undefined}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("editor.langTabs.label"),
            onChange: setLang,
            missing: !values.nameEn.trim()
              ? { languages: ["en"], label: t("editor.langTabs.untranslated") }
              : undefined,
          }}
        />

        <AdminTextField
          clearable
          label={`${t("field.season")} ${tLang(lang)}`}
          hint={t("field.seasonHint")}
          value={values[fields.season]}
          onValueChange={(value) => set(fields.season, value)}
          maxLength={COLLECTION_TEXT_LIMITS.season}
          placeholder={t(`field.placeholders.${lang}.season`)}
        />

        <AdminTextField
          clearable
          label={`${t("field.tagline")} ${tLang(lang)}`}
          value={values[fields.tagline]}
          onValueChange={(value) => set(fields.tagline, value)}
          maxLength={COLLECTION_TEXT_LIMITS.tagline}
          placeholder={t(`field.placeholders.${lang}.tagline`)}
        />
      </div>
    </AdminDialog>
  );
}

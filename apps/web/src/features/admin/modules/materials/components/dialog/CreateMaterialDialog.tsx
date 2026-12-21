"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_CONTENT_LANGS,
  AdminDialog,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createMaterialAction } from "../../actions/materials.actions";

/** Tạo nhanh chất liệu với mã tự sinh rồi chuyển sang màn chi tiết để nhập thông số */
export function CreateMaterialDialog({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("AdminPage.materials");
  const tLang = useTranslations("AdminPage.langSuffix");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [nameError, setNameError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isNavigating, startTransition] = useTransition();
  const isLoading = isSubmitting || isNavigating;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;
    if (!name.trim()) {
      setLang("vi");
      setNameError(true);
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await createMaterialAction({ name, nameEn });
      if (!res.success) {
        notify.error(res.error, "MATERIAL_CREATE_FAILED");
        return;
      }
      notify.success(t("create.success"));
      startTransition(() => router.push(`/admin/catalog/materials/${res.data.id}`));
    } catch (error) {
      notify.error(error, "MATERIAL_CREATE_FAILED");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminDialog
      open
      onOpenChange={(open) => {
        if (!isLoading) onOpenChange(open);
      }}
      title={t("create.title")}
      description={t("create.description")}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" disabled={isLoading} onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {isLoading ? t("processing") : t("create.submit")}
          </button>
        </>
      }
    >
      <fieldset disabled={isLoading} className="min-w-0 space-y-4" aria-busy={isLoading}>
        <AdminTextField
          autoFocus
          key={lang}
          clearable
          required={lang === "vi"}
          label={`${t("field.name")} ${tLang(lang)}`}
          value={lang === "vi" ? name : nameEn}
          onValueChange={(value) => {
            if (lang === "vi") {
              setName(value);
              setNameError(false);
            } else {
              setNameEn(value);
            }
          }}
          maxLength={120}
          placeholder={t(`placeholders.${lang}.name`)}
          error={lang === "vi" && nameError ? t("create.nameRequired") : undefined}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("editor.langLabel"),
            onChange: setLang,
            missing: !nameEn.trim() ? { languages: ["en"], label: t("editor.langLabel") } : undefined,
          }}
        />
        <AdminTextField
          label={t("field.code")}
          hint={t("hints.code")}
          value={t("create.autoCode")}
          disabled
          inputClassName="font-mono"
        />
      </fieldset>
      {isLoading && (
        <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-white/85">
          <Loader2 className="size-7 animate-spin text-[#18181B]" aria-hidden />
          <span className="sr-only">{t("processing")}</span>
        </div>
      )}
    </AdminDialog>
  );
}

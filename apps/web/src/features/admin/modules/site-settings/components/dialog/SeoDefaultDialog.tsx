"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ADMIN_CONTENT_LANGS,
  AdminDialog,
  AdminImageSlot,
  AdminMediaGroup,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { type SiteSeoOpsSettings } from "../../types/siteSettings.types";
import { DialogSaveFooter, useDialogCloseGuard } from "./DialogSaveFooter";

/** Dialog SEO mặc định (meta title, meta description, OG image) */
export function SeoDefaultDialog({
  open,
  onOpenChange,
  value,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteSeoOpsSettings;
  saving: boolean;
  onSave: (
    patch: Pick<SiteSeoOpsSettings, "metaTitleVi" | "metaTitleEn" | "metaDescriptionVi" | "metaDescriptionEn" | "ogImageUrl">
  ) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  const makeInitial = () => ({
    metaTitleVi: value.metaTitleVi,
    metaTitleEn: value.metaTitleEn,
    metaDescriptionVi: value.metaDescriptionVi,
    metaDescriptionEn: value.metaDescriptionEn,
    ogImageUrl: value.ogImageUrl,
  });

  const [prevOpen, setPrevOpen] = useState(open);
  const [draft, setDraft] = useState(makeInitial);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setDraft(makeInitial());
  }

  const initialSnapshot = makeInitial();
  const dirty = JSON.stringify(draft) !== JSON.stringify(initialSnapshot);
  const closeGuard = useDialogCloseGuard({
    dirty,
    blocked: saving,
    onClose: () => onOpenChange(false),
  });

  const missingEn = !draft.metaTitleEn.trim() || !draft.metaDescriptionEn.trim();

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={closeGuard.handleOpenChange}
        title={t("seo.title")}
        description={t("seo.description")}
        size="lg"
        footer={
          <DialogSaveFooter
            dirty={dirty}
            saving={saving}
            onDiscard={() => setDraft(initialSnapshot)}
            onSave={handleSave}
          />
        }
      >
        <div className="space-y-4">
          <AdminTextField
            clearable
            label={t(lang === "vi" ? "seo.metaTitleVi" : "seo.metaTitleEn")}
            value={lang === "vi" ? draft.metaTitleVi : draft.metaTitleEn}
            onValueChange={(next) =>
              setDraft((prev) => (lang === "vi" ? { ...prev, metaTitleVi: next } : { ...prev, metaTitleEn: next }))
            }
            placeholder={t(lang === "vi" ? "seo.placeholder.metaTitleVi" : "seo.placeholder.metaTitleEn")}
            maxLength={120}
            languageSelector={{
              value: lang,
              languages: ADMIN_CONTENT_LANGS,
              label: t("langLabel"),
              onChange: setLang,
              missing: missingEn ? { languages: ["en"], label: t("missingEn") } : undefined,
            }}
          />

          <AdminTextArea
            label={t(lang === "vi" ? "seo.metaDescriptionVi" : "seo.metaDescriptionEn")}
            rows={3}
            maxLength={320}
            showCount
            countPosition="inside"
            value={lang === "vi" ? draft.metaDescriptionVi : draft.metaDescriptionEn}
            onValueChange={(next) =>
              setDraft((prev) =>
                lang === "vi"
                  ? { ...prev, metaDescriptionVi: next.slice(0, 320) }
                  : { ...prev, metaDescriptionEn: next.slice(0, 320) }
              )
            }
            placeholder={t(lang === "vi" ? "seo.placeholder.metaDescriptionVi" : "seo.placeholder.metaDescriptionEn")}
          />

          <div className="space-y-1.5">
            <AdminMediaGroup title={t("seo.ogImage")}>
              <AdminImageSlot
                value={draft.ogImageUrl ?? ""}
                onChange={(url) => setDraft((prev) => ({ ...prev, ogImageUrl: url || null }))}
                aspectClass="aspect-[1200/630]"
                folder="general"
                dashedPlaceholder
                placeholderText={t("seo.uploadOg")}
                uploadingText={t("brand.uploading")}
                disabled={saving}
              />
            </AdminMediaGroup>
            <p className="text-xs text-[#71717A]">{t("seo.ogImageHint")}</p>
          </div>
        </div>
      </AdminDialog>
      {closeGuard.confirmCloseDialog}
    </>
  );
}

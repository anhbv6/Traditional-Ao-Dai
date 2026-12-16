"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ADMIN_CONTENT_LANGS,
  AdminDialog,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { type SiteThemeSettings } from "../../types/siteSettings.types";
import { DialogSaveFooter, useDialogCloseGuard } from "./DialogSaveFooter";

/** Dialog Thanh thông báo đầu trang (bật/tắt nằm ngoài màn chính BrandTab) */
export function AnnouncementBarDialog({
  open,
  onOpenChange,
  value,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteThemeSettings;
  saving: boolean;
  onSave: (patch: Pick<SiteThemeSettings, "announcementVi" | "announcementEn" | "announcementLink">) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  const makeInitial = () => ({
    announcementVi: value.announcementVi,
    announcementEn: value.announcementEn,
    announcementLink: value.announcementLink,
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

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={closeGuard.handleOpenChange}
      title={t("theme.announcementTitle")}
      description={t("theme.announcementDescription")}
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
          label={t(lang === "vi" ? "theme.announcementTextVi" : "theme.announcementTextEn")}
          value={lang === "vi" ? draft.announcementVi : draft.announcementEn}
          onValueChange={(next) =>
            setDraft((prev) => (lang === "vi" ? { ...prev, announcementVi: next } : { ...prev, announcementEn: next }))
          }
          placeholder={t(lang === "vi" ? "theme.announcementPlaceholderVi" : "theme.announcementPlaceholderEn")}
          maxLength={240}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("langLabel"),
            onChange: setLang,
            missing: !draft.announcementEn.trim() ? { languages: ["en"], label: t("missingEn") } : undefined,
          }}
        />

        <AdminTextField
          label={t("theme.announcementLink")}
          hint={t("theme.announcementLinkHint")}
          value={draft.announcementLink}
          onValueChange={(announcementLink) => setDraft((prev) => ({ ...prev, announcementLink }))}
          placeholder={t("theme.announcementLinkPlaceholder")}
        />
      </div>
    </AdminDialog>
    {closeGuard.confirmCloseDialog}
    </>
  );
}

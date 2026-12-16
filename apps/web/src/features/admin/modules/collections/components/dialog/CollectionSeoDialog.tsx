"use client";

import { useState } from "react";
import { Search, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminLangSwitch,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  CollectionSeoField,
  type CollectionSeoDraft,
  type CollectionSeoPreviewMeta,
} from "../editor/CollectionSeoField";

/**
 * Dialog SEO của bộ sưu tập — có luồng nháp cục bộ, Hoàn tác & Lưu trực tiếp độc lập với màn chính,
 * kèm cảnh báo khi đóng hoặc hoàn tác lúc đang có thay đổi chưa lưu (`dirty`).
 */
export function CollectionSeoDialog({
  open,
  onOpenChange,
  initialValue,
  previewMeta,
  slugLocked,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: CollectionSeoDraft;
  previewMeta: CollectionSeoPreviewMeta;
  slugLocked: boolean;
  saving: boolean;
  onSave: (next: CollectionSeoDraft) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.collections");
  const locale = useLocale();
  const [lang, setLang] = useState<AdminContentLang>(locale === "en" ? "en" : "vi");
  const [draft, setDraft] = useState<CollectionSeoDraft>(() => ({ ...initialValue }));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initialValue);

  const handleOpenChange = (next: boolean) => {
    if (next) return;
    if (saving) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={handleOpenChange}
        icon={Search}
        title={t("editor.sections.seo")}
        description={t("editor.sections.seoHint")}
        size="lg"
        headerAside={
          <AdminLangSwitch value={lang} onChange={setLang} label={t("editor.langTabs.label")} className="mt-1" />
        }
        footer={
          <>
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDiscard(true)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("editor.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={handleSave}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {saving ? t("saving") : t("editor.save")}
            </button>
          </>
        }
      >
        <CollectionSeoField
          values={draft}
          previewMeta={previewMeta}
          slugLocked={slugLocked}
          lang={lang}
          onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
        />
      </AdminDialog>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => setDraft({ ...initialValue })}
      />
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}

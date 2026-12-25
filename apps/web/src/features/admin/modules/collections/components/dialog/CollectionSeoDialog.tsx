"use client";

import { useState } from "react";
import { Search, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  CollectionSeoField,
  type CollectionSeoDraft,
  type CollectionSeoPreviewMeta,
} from "../editor/CollectionSeoField";

/**
 * Dialog SEO & đường dẫn của bộ sưu tập — chọn ngôn ngữ ngay trong ô Tiêu đề SEO,
 * đường dẫn cố định trung lập VI/EN, có luồng Hoàn tác & Lưu trực tiếp độc lập với màn chính.
 */
export function CollectionSeoDialog({
  open,
  onOpenChange,
  slug,
  initialValue,
  previewMeta,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  initialValue: CollectionSeoDraft;
  previewMeta: CollectionSeoPreviewMeta;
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
    if (next || saving) return;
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
        title={t("seoDialog.open")}
        description={t("editor.sections.seoHint")}
        size="lg"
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
              {saving ? t("editor.saving") : t("editor.save")}
            </button>
          </>
        }
      >
        <CollectionSeoField
          slug={slug}
          values={draft}
          previewMeta={previewMeta}
          lang={lang}
          onLangChange={setLang}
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

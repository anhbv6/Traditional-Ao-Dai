"use client";

import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
} from "@/features/admin/core/ui";

/** Dialog xác nhận xóa chuyên mục bài viết hoặc chủ đề FAQ */
export function ConfirmDeleteTaxonomyDialog({
  open,
  name,
  code,
  deleting,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  name: string;
  code: string;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("AdminPage.cms");

  return (
    <AdminDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !deleting) onCancel();
      }}
      tone="danger"
      title={t("taxonomyManager.deleteDialog.title", { name })}
      description={code}
      footer={
        <>
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
          >
            {t("taxonomyManager.deleteDialog.confirm")}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#3F3F46]">{t("taxonomyManager.deleteDialog.body")}</p>
    </AdminDialog>
  );
}

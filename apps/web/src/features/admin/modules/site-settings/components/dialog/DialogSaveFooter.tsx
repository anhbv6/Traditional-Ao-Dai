"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminConfirmDiscardDialog,
} from "@/features/admin/core/ui";

/**
 * Chân dialog chuẩn có luồng Hoàn tác (kèm hộp thoại xác nhận khi dirty) & Lưu riêng biệt.
 */
export function DialogSaveFooter({
  dirty,
  saving,
  saveDisabled,
  onDiscard,
  onSave,
}: {
  dirty: boolean;
  saving: boolean;
  saveDisabled?: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  return (
    <>
      {dirty && (
        <button
          type="button"
          disabled={saving}
          onClick={() => setConfirmDiscard(true)}
          className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
        >
          <Undo2 size={15} aria-hidden /> {t("discard")}
        </button>
      )}
      <button
        type="button"
        disabled={!dirty || saving || saveDisabled}
        onClick={onSave}
        className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
      >
        {saving ? t("saving") : t("saveChanges")}
      </button>

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={onDiscard}
      />
    </>
  );
}

/**
 * Hook bảo vệ đóng dialog khi đang có thay đổi chưa lưu (`dirty`):
 * bấm đóng / click nền sẽ mở hộp thoại xác nhận thay vì mất dữ liệu ngay.
 */
export function useDialogCloseGuard({
  dirty,
  blocked = false,
  onClose,
}: {
  dirty: boolean;
  blocked?: boolean;
  onClose: () => void;
}) {
  const [confirmClose, setConfirmClose] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (next) return;
    if (blocked) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onClose();
  };

  return {
    handleOpenChange,
    confirmClose,
    setConfirmClose,
    confirmCloseDialog: (
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={onClose}
      />
    ),
  };
}

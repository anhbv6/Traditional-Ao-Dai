"use client";

import { type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminDialogFooter,
} from "./AdminDialog";

export interface AdminConfirmActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel?: ReactNode;
  /** `danger` cho thao tác xóa / ẩn khỏi cửa hàng; `default` cho thao tác mở bán / kích hoạt */
  tone?: "default" | "danger";
  pending?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Hộp thoại xác nhận dùng chung cho mọi thao tác nhạy cảm trong khu quản trị
 * (ẩn / mở bán, xóa biến thể, xóa ảnh, xóa mục con...).
 */
export function AdminConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "default",
  pending = false,
  onConfirm,
}: AdminConfirmActionDialogProps) {
  const t = useTranslations("AdminPage.dialog");

  return (
    <AdminDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      icon={tone === "danger" ? AlertTriangle : undefined}
      tone={tone}
      title={title}
      description={description}
      size="sm"
      bare
    >
      <AdminDialogFooter>
        <button
          type="button"
          disabled={pending}
          onClick={() => onOpenChange(false)}
          className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
        >
          {cancelLabel ?? t("close")}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => void onConfirm()}
          className={tone === "danger" ? ADMIN_DIALOG_DANGER_BUTTON_CLASS : ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
        >
          {confirmLabel}
        </button>
      </AdminDialogFooter>
    </AdminDialog>
  );
}

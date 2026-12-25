"use client";

import { useState, type FormEvent } from "react";
import { Check, KeyRound, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { newPasswordSchema } from "@repo/shared/validation";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { AdminButton, AdminDialog, AdminTextField } from "../../ui";
import { changeAdminPasswordAction } from "../actions/session.actions";

interface AdminChangePasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Chấm điểm độ mạnh mật khẩu 0..4 (dùng làm thanh phản hồi trực quan, không chặn khi đã đạt schema) */
function evaluatePasswordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(4, Math.max(1, score)) as 1 | 2 | 3 | 4;
}

const STRENGTH_BAR_CLASS = [
  "bg-[#E4E4E7]",
  "bg-rose-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-emerald-600",
] as const;

const STRENGTH_KEYS = ["none", "weak", "fair", "good", "strong"] as const;

/**
 * Dialog Đổi mật khẩu riêng biệt cho tài khoản quản trị viên / nhân viên.
 * Sau khi đổi mật khẩu thành công, mọi phiên khác (kể cả Storefront) sẽ bị thu hồi tự động.
 */
export function AdminChangePasswordDialog({ open, onOpenChange }: AdminChangePasswordDialogProps) {
  const notify = useNotify();
  const tToast = useTranslations("AdminPage.toasts");
  const tErr = useTranslations("Errors");
  const t = useTranslations("AdminPage.profileDialog");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  // Làm trống ô nhập mỗi lần mở dialog mới
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowErrors(false);
    }
  }

  const currentPasswordError = !currentPassword ? tErr("CURRENT_PASSWORD_REQUIRED") : undefined;
  const parsedNewPassword = newPassword ? newPasswordSchema.safeParse(newPassword) : null;
  const newPasswordError = !newPassword
    ? tToast("newPasswordRequired")
    : parsedNewPassword && !parsedNewPassword.success
      ? tErr(parsedNewPassword.error.issues[0]?.message || "PASSWORD_MIN_LENGTH")
      : undefined;
  const confirmPasswordError =
    !confirmPassword || newPassword !== confirmPassword ? tToast("passwordMismatch") : undefined;

  const strength = evaluatePasswordStrength(newPassword);
  const hasMinLength = newPassword.length >= 6;
  const matchesConfirm = Boolean(newPassword) && newPassword === confirmPassword;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (currentPasswordError || newPasswordError || confirmPasswordError) return;

    setIsSaving(true);
    try {
      const res = await changeAdminPasswordAction({ currentPassword, newPassword });

      if (!res.success) {
        notify.error(res.error, "CHANGE_PASSWORD_FAILED");
        return;
      }

      notify.success(tToast("passwordChangeSuccess"));
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={KeyRound}
      title={t("passwordDialogTitle")}
      description={t("passwordDialogSubtitle")}
      size="md"
      onSubmit={handleSubmit}
      bodyClassName="space-y-4"
      footer={
        <>
          <AdminButton variant="secondary" size="md" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </AdminButton>
          <AdminButton
            type="submit"
            variant="primary"
            size="md"
            loading={isSaving}
            loadingText={t("updating")}
          >
            {t("updatePassword")}
          </AdminButton>
        </>
      }
    >
      <AdminTextField
        autoFocus
        required
        type="password"
        passwordToggle
        autoComplete="current-password"
        label={t("currentPassword")}
        value={currentPassword}
        onValueChange={setCurrentPassword}
        placeholder={t("currentPasswordPlaceholder")}
        error={showErrors ? currentPasswordError : undefined}
      />

      <div className="space-y-2.5 border-t border-dashed border-[#E4E4E7] pt-4">
        <AdminTextField
          required
          type="password"
          passwordToggle
          autoComplete="new-password"
          label={t("newPassword")}
          value={newPassword}
          onValueChange={setNewPassword}
          placeholder={t("newPasswordPlaceholder")}
          error={showErrors ? newPasswordError : undefined}
        />

        {/* Thanh đo độ mạnh mật khẩu 4 nấc — chỉ hiện khi người dùng bắt đầu nhập */}
        {newPassword.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#71717A]">{t("passwordStrength.label")}</span>
              <span className="font-medium text-[#09090B]">
                {t(`passwordStrength.${STRENGTH_KEYS[strength]}`)}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5" aria-hidden>
              {[1, 2, 3, 4].map((step) => (
                <span
                  key={step}
                  className={cn(
                    "h-1 rounded-full transition-colors",
                    step <= strength ? STRENGTH_BAR_CLASS[strength] : "bg-[#E4E4E7]"
                  )}
                />
              ))}
            </div>
          </div>
        )}

        <AdminTextField
          required
          type="password"
          passwordToggle
          autoComplete="new-password"
          label={t("confirmPassword")}
          value={confirmPassword}
          onValueChange={setConfirmPassword}
          placeholder={t("confirmPasswordPlaceholder")}
          error={showErrors ? confirmPasswordError : undefined}
        />

        {/* Kiểm tra nhanh 2 điều kiện cơ bản */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-[#71717A]">
          <span className={cn("inline-flex items-center gap-1.5", hasMinLength && "text-emerald-700")}>
            <Check size={13} className={hasMinLength ? "text-emerald-600" : "text-[#D4D4D8]"} aria-hidden />
            {t("passwordRuleLength")}
          </span>
          <span className={cn("inline-flex items-center gap-1.5", matchesConfirm && "text-emerald-700")}>
            <Check size={13} className={matchesConfirm ? "text-emerald-600" : "text-[#D4D4D8]"} aria-hidden />
            {t("passwordRuleMatch")}
          </span>
        </div>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2.5 text-xs leading-relaxed text-[#52525B]">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#71717A]" aria-hidden />
        <span>{t("passwordSessionNotice")}</span>
      </p>
    </AdminDialog>
  );
}

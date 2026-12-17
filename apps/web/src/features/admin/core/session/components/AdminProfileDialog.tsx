"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { User } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { newPasswordSchema, vietnamPhoneSchema } from "@repo/shared/validation";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { uploadImageApi } from "@/features/upload";
import {
  AdminButton,
  AdminDialog,
  AdminInfoTip,
  AdminTabs,
  AdminTabsList,
  AdminTabsTrigger,
  AdminTextField,
} from "../../ui";
import { changeAdminPasswordAction, updateAdminProfileAction } from "../actions/session.actions";
import { useAdminSession, useAdminSessionCache } from "../hooks/useAdminSession";

interface AdminProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Dialog hồ sơ tài khoản khu quản trị: cập nhật thông tin cá nhân và đổi mật khẩu.
 */
export function AdminProfileDialog({ open, onOpenChange }: AdminProfileDialogProps) {
  const { user, isAdmin } = useAdminSession({ force: true });
  const sessionCache = useAdminSessionCache();
  const notify = useNotify();
  const router = useRouter();
  const tToast = useTranslations("AdminPage.toasts");
  const tErr = useTranslations("Errors");
  const t = useTranslations("AdminPage.profileDialog");

  const [activeTab, setActiveTab] = useState<"info" | "security">("info");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingInfo, setIsSavingInfo] = useState(false);
  const [showInfoErrors, setShowInfoErrors] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSavingSecurity, setIsSavingSecurity] = useState(false);
  const [showSecurityErrors, setShowSecurityErrors] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Nạp lại form mỗi khi mở dialog (điều chỉnh state theo prop ngay trong render, không dùng effect)
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const syncKey = open && user ? user.id : null;
  if (syncKey !== syncedFor) {
    setSyncedFor(syncKey);
    if (open && user) {
      setActiveTab("info");
      setName(user.name || "");
      setPhone(user.phone || "");
      setAvatarUrl(user.avatarUrl || "");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowInfoErrors(false);
      setShowSecurityErrors(false);
    }
  }

  const infoDirty =
    Boolean(user) &&
    (name.trim() !== (user?.name || "").trim() ||
      phone.trim() !== (user?.phone || "").trim() ||
      avatarUrl !== (user?.avatarUrl || ""));

  const nameError = !name.trim() ? tToast("nameRequired") : undefined;
  const phoneError =
    phone.trim() && !vietnamPhoneSchema.safeParse(phone.trim()).success ? tErr("INVALID_PHONE_NUMBER") : undefined;

  const currentPasswordError = !currentPassword ? tErr("CURRENT_PASSWORD_REQUIRED") : undefined;
  const parsedNewPassword = newPassword ? newPasswordSchema.safeParse(newPassword) : null;
  const newPasswordError = !newPassword
    ? tToast("newPasswordRequired")
    : parsedNewPassword && !parsedNewPassword.success
      ? tErr(parsedNewPassword.error.issues[0]?.message || "PASSWORD_MIN_LENGTH")
      : undefined;
  const confirmPasswordError =
    newPassword !== confirmPassword ? tToast("passwordMismatch") : undefined;

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      notify.error("ONLY_IMAGE_FILES_ALLOWED");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      notify.error(tToast("avatarTooLarge"));
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const res = await uploadImageApi(file, "avatars");
      if (res?.data?.url) {
        setAvatarUrl(res.data.url);
        notify.success(tToast("avatarUploadSuccess"));
      }
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveInfo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowInfoErrors(true);
    if (nameError || phoneError || !infoDirty) return;

    setIsSavingInfo(true);
    try {
      const res = await updateAdminProfileAction({
        name: name.trim(),
        phone: phone.trim(),
        avatarUrl,
      });

      if (!res.success) {
        notify.error(res.error, "PROFILE_UPDATE_FAILED");
        return;
      }

      sessionCache.set(res.data);
      notify.success(tToast("profileUpdateSuccess"));
      router.refresh();
      onOpenChange(false);
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleSaveSecurity = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowSecurityErrors(true);
    if (currentPasswordError || newPasswordError || confirmPasswordError) return;

    setIsSavingSecurity(true);
    try {
      const res = await changeAdminPasswordAction({ currentPassword, newPassword });

      if (!res.success) {
        notify.error(res.error, "CHANGE_PASSWORD_FAILED");
        return;
      }

      notify.success(tToast("passwordChangeSuccess"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowSecurityErrors(false);
      onOpenChange(false);
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const displayName = name.trim() || user?.name || user?.email || "A";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={User}
      title={t("title")}
      description={t("subtitle")}
      size="md"
      onSubmit={activeTab === "info" ? handleSaveInfo : handleSaveSecurity}
      toolbar={
        <AdminTabs
          variant="line"
          value={activeTab}
          onValueChange={(next) => {
            setActiveTab(next as "info" | "security");
            setShowInfoErrors(false);
            setShowSecurityErrors(false);
          }}
        >
          <AdminTabsList className="border-b-0">
            <AdminTabsTrigger value="info" className="px-0 py-2 text-sm sm:px-0 mr-5">
              {t("tabProfile")}
            </AdminTabsTrigger>
            <AdminTabsTrigger value="security" className="px-0 py-2 text-sm sm:px-0">
              {t("tabPassword")}
            </AdminTabsTrigger>
          </AdminTabsList>
        </AdminTabs>
      }
      footer={
        <>
          <AdminButton variant="secondary" size="md" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </AdminButton>
          {activeTab === "info" ? (
            <AdminButton
              type="submit"
              variant="primary"
              size="md"
              loading={isSavingInfo}
              loadingText={t("saving")}
              disabled={isUploadingAvatar || !infoDirty}
            >
              {t("save")}
            </AdminButton>
          ) : (
            <AdminButton
              type="submit"
              variant="primary"
              size="md"
              loading={isSavingSecurity}
              loadingText={t("updating")}
            >
              {t("updatePassword")}
            </AdminButton>
          )}
        </>
      }
    >
      {activeTab === "info" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3.5 border-b border-dashed border-[#E4E4E7] pb-4">
            <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border border-[#E4E4E7] bg-[#F4F4F5] text-base font-semibold text-[#18181B]">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- avatar URL tùy ý (Cloudinary), không tối ưu qua next/image
                <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
              ) : (
                <span>{initial}</span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-sm">
                <span className="truncate font-semibold text-[#09090B]">{displayName}</span>
                <span className="text-[#D4D4D8]" aria-hidden>
                  ·
                </span>
                <span className="shrink-0 text-xs text-[#71717A]">
                  {isAdmin ? t("roleAdmin") : t("roleStaff")}
                </span>
              </div>

              <div className="mt-0.5 flex items-center gap-1 text-xs text-[#71717A]">
                <span className="truncate">{user?.email || "—"}</span>
                <AdminInfoTip content={t("emailReadonly")} />
              </div>

              <div className="mt-2 flex items-center gap-1.5">
                <AdminButton
                  variant="secondary"
                  size="xs"
                  loading={isUploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t("chooseAvatar")}
                </AdminButton>
                {avatarUrl && (
                  <AdminButton
                    variant="ghost"
                    size="xs"
                    disabled={isUploadingAvatar}
                    onClick={() => setAvatarUrl("")}
                    className="hover:text-rose-600"
                  >
                    {t("removeAvatar")}
                  </AdminButton>
                )}
                <AdminInfoTip content={t("avatarHint")} />
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>

          <AdminTextField
            required
            label={t("fullName")}
            value={name}
            onValueChange={setName}
            placeholder={t("fullNamePlaceholder")}
            error={showInfoErrors ? nameError : undefined}
          />

          <AdminTextField
            type="tel"
            label={t("phone")}
            value={phone}
            onValueChange={setPhone}
            placeholder={t("phonePlaceholder")}
            error={showInfoErrors ? phoneError : undefined}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <AdminTextField
            required
            type="password"
            passwordToggle
            label={t("currentPassword")}
            value={currentPassword}
            onValueChange={setCurrentPassword}
            placeholder={t("currentPasswordPlaceholder")}
            error={showSecurityErrors ? currentPasswordError : undefined}
          />

          <AdminTextField
            required
            type="password"
            passwordToggle
            label={t("newPassword")}
            hint={t("newPasswordPlaceholder")}
            value={newPassword}
            onValueChange={setNewPassword}
            placeholder={t("newPasswordPlaceholder")}
            error={showSecurityErrors ? newPasswordError : undefined}
          />

          <AdminTextField
            required
            type="password"
            passwordToggle
            label={t("confirmPassword")}
            value={confirmPassword}
            onValueChange={setConfirmPassword}
            placeholder={t("confirmPasswordPlaceholder")}
            error={showSecurityErrors ? confirmPasswordError : undefined}
          />
        </div>
      )}
    </AdminDialog>
  );
}

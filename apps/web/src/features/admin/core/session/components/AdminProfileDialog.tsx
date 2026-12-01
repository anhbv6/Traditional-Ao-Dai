"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Loader2, Lock, Phone, ShieldCheck, User, UserCog } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { vietnamPhoneSchema } from "@repo/shared/validation";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { uploadImageApi } from "@/features/upload";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminInfoTip,
  AdminTabs,
  AdminTabsList,
  AdminTabsTrigger,
  AdminTextField,
  AdminTooltip,
} from "../../ui";
import { changeAdminPasswordAction, updateAdminProfileAction } from "../actions/session.actions";
import { useAdminSession, useAdminSessionCache } from "../hooks/useAdminSession";

interface AdminProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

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
  const newPasswordError = !newPassword
    ? tToast("newPasswordRequired")
    : newPassword.length < 6
      ? tErr("PASSWORD_MIN_LENGTH")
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
      icon={UserCog}
      title={t("title")}
      description={t("subtitle")}
      size="md"
      onSubmit={activeTab === "info" ? handleSaveInfo : handleSaveSecurity}
      toolbar={
        <AdminTabs
          variant="pill"
          value={activeTab}
          onValueChange={(next) => {
            setActiveTab(next as "info" | "security");
            setShowInfoErrors(false);
            setShowSecurityErrors(false);
          }}
        >
          <AdminTabsList className="grid w-full grid-cols-2">
            <AdminTabsTrigger value="info">
              <User size={14} aria-hidden />
              {t("tabProfile")}
            </AdminTabsTrigger>
            <AdminTabsTrigger value="security">
              <Lock size={14} aria-hidden />
              {t("tabPassword")}
            </AdminTabsTrigger>
          </AdminTabsList>
        </AdminTabs>
      }
      footer={
        activeTab === "info" ? (
          <>
            <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={isSavingInfo || isUploadingAvatar || !infoDirty}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {isSavingInfo ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden />
                  <span>{t("saving")}</span>
                </>
              ) : (
                <span>{t("save")}</span>
              )}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
              {t("cancel")}
            </button>
            <button type="submit" disabled={isSavingSecurity} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
              {isSavingSecurity ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden />
                  <span>{t("updating")}</span>
                </>
              ) : (
                <span>{t("updatePassword")}</span>
              )}
            </button>
          </>
        )
      }
    >
      {activeTab === "info" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-4 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]/80 p-3.5">
            <div className="relative shrink-0">
              <div className="grid size-16 place-items-center overflow-hidden rounded-full bg-[#18181B] text-lg font-semibold text-white ring-1 ring-[#E4E4E7]">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- avatar URL tùy ý (Cloudinary), không tối ưu qua next/image
                  <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
                ) : (
                  <span>{initial}</span>
                )}
              </div>

              <AdminTooltip content={t("changeAvatar")}>
                <button
                  type="button"
                  disabled={isUploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={t("changeAvatar")}
                  className="absolute -bottom-0.5 -right-0.5 grid size-7 cursor-pointer place-items-center rounded-full border border-white bg-[#18181B] text-white shadow-sm transition-colors hover:bg-[#09090B] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isUploadingAvatar ? <Loader2 size={12} className="animate-spin" /> : <Camera size={12} />}
                </button>
              </AdminTooltip>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-semibold text-[#09090B]">{displayName}</p>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-0.5 text-2xs font-medium text-[#3F3F46] ring-1 ring-[#E4E4E7]">
                  <ShieldCheck size={11} className="text-[#52525B]" aria-hidden />
                  {isAdmin ? t("roleAdmin") : t("roleStaff")}
                </span>
              </div>

              <div className="mt-0.5 flex items-center gap-1 text-xs text-[#71717A]">
                <span className="truncate">{user?.email || "—"}</span>
                <AdminInfoTip content={t("emailReadonly")} />
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer font-medium text-[#09090B] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {t("chooseAvatar")}
                  </button>
                  <AdminInfoTip content={t("avatarHint")} />
                </span>
                {avatarUrl && (
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={() => setAvatarUrl("")}
                    className="cursor-pointer text-[#71717A] transition-colors hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {t("removeAvatar")}
                  </button>
                )}
              </div>
            </div>
          </div>

          <AdminTextField
            required
            label={t("fullName")}
            prefix={<User size={15} />}
            value={name}
            onValueChange={setName}
            placeholder={t("fullNamePlaceholder")}
            error={showInfoErrors ? nameError : undefined}
          />

          <AdminTextField
            type="tel"
            label={t("phone")}
            prefix={<Phone size={15} />}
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
            prefix={<Lock size={15} />}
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
            prefix={<Lock size={15} />}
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
            prefix={<Lock size={15} />}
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

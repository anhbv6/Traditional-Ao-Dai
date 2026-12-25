"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Lock, Trash2, UserRoundPen } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { vietnamPhoneSchema } from "@repo/shared/validation";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { uploadImageApi } from "@/features/upload";
import { AdminButton, AdminDialog, AdminTextField } from "../../ui";
import { updateAdminProfileAction } from "../actions/session.actions";
import { useAdminSession, useAdminSessionCache } from "../hooks/useAdminSession";

interface AdminProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Dialog Sửa hồ sơ tài khoản quản trị: cập nhật ảnh đại diện, họ tên và số điện thoại.
 * Tách riêng khỏi dialog Đổi mật khẩu để mỗi luồng gọn gàng và tập trung.
 */
export function AdminProfileDialog({ open, onOpenChange }: AdminProfileDialogProps) {
  const { user, isAdmin } = useAdminSession({ force: true });
  const sessionCache = useAdminSessionCache();
  const notify = useNotify();
  const router = useRouter();
  const tToast = useTranslations("AdminPage.toasts");
  const tErr = useTranslations("Errors");
  const t = useTranslations("AdminPage.profileDialog");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Nạp lại form mỗi khi mở dialog (điều chỉnh state theo prop ngay trong render, không dùng effect)
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const syncKey = open && user ? `${user.id}:${user.name ?? ""}:${user.phone ?? ""}:${user.avatarUrl ?? ""}` : null;
  if (syncKey !== syncedFor) {
    setSyncedFor(syncKey);
    if (open && user) {
      setName(user.name || "");
      setPhone(user.phone || "");
      setAvatarUrl(user.avatarUrl || "");
      setShowErrors(false);
    }
  }

  const isDirty =
    Boolean(user) &&
    (name.trim() !== (user?.name || "").trim() ||
      phone.trim() !== (user?.phone || "").trim() ||
      avatarUrl !== (user?.avatarUrl || ""));

  const nameError = !name.trim() ? tToast("nameRequired") : undefined;
  const phoneError =
    phone.trim() && !vietnamPhoneSchema.safeParse(phone.trim()).success ? tErr("INVALID_PHONE_NUMBER") : undefined;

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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (nameError || phoneError || !isDirty) return;

    setIsSaving(true);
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
      setIsSaving(false);
    }
  };

  const displayName = name.trim() || user?.name || user?.email || "A";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={UserRoundPen}
      title={t("title")}
      description={t("profileSubtitle")}
      size="md"
      onSubmit={handleSubmit}
      bodyClassName="space-y-5"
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
            loadingText={t("saving")}
            disabled={isUploadingAvatar || !isDirty}
          >
            {t("save")}
          </AdminButton>
        </>
      }
    >
      {/* Khối ảnh đại diện & định danh vai trò */}
      <div className="flex items-center gap-4 border-b border-dashed border-[#E4E4E7] pb-5">
        <button
          type="button"
          disabled={isUploadingAvatar}
          onClick={() => fileInputRef.current?.click()}
          aria-label={t("changeAvatar")}
          className="group relative grid size-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full border border-[#E4E4E7] bg-[#F4F4F5] text-lg font-semibold text-[#09090B] outline-none transition-colors hover:border-[#18181B] focus-visible:ring-2 focus-visible:ring-[#18181B]/20 disabled:cursor-wait"
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatar URL tùy ý (Cloudinary), không tối ưu qua next/image
            <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
          ) : (
            <span>{initial}</span>
          )}
          <span
            aria-hidden
            className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100"
          >
            <Camera size={16} />
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-body font-semibold text-[#09090B]">{displayName}</p>
            <span className="shrink-0 rounded-md bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#52525B]">
              {isAdmin ? t("roleAdmin") : t("roleStaff")}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("avatarHint")}</p>
          <div className="mt-2.5 flex items-center gap-2">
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
                icon={<Trash2 size={12} />}
                className="text-[#71717A] hover:text-rose-600"
              >
                {t("removeAvatar")}
              </AdminButton>
            )}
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

      {/* Thông tin tài khoản */}
      <div className="space-y-4">
        <AdminTextField
          label={t("loginEmail")}
          hint={t("emailReadonly")}
          value={user?.email || ""}
          disabled
          onValueChange={() => {}}
          suffix={<Lock size={13} className="text-[#A1A1AA]" aria-hidden />}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <AdminTextField
            required
            label={t("fullName")}
            value={name}
            onValueChange={setName}
            placeholder={t("fullNamePlaceholder")}
            error={showErrors ? nameError : undefined}
          />

          <AdminTextField
            type="tel"
            label={t("phone")}
            value={phone}
            onValueChange={setPhone}
            placeholder={t("phonePlaceholder")}
            error={showErrors ? phoneError : undefined}
          />
        </div>
      </div>
    </AdminDialog>
  );
}

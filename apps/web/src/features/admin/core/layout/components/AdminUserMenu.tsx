"use client";

import { ChevronDown, ChevronsUpDown, KeyRound, LogOut, Moon, Sun, UserRoundPen } from "lucide-react";
import { useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAdminTheme } from "../hooks/useAdminTheme";
import { type AdminUserMenuProps } from "../types/header.types";

const TRIGGER_FOCUS_CLASS =
  "cursor-pointer outline-none transition-colors hover:bg-[#F4F4F5] focus-visible:ring-2 focus-visible:ring-[#18181B]/15 data-popup-open:bg-[#F4F4F5]";

export function AdminUserMenu({
  user,
  isSuperAdmin,
  isLoggingOut,
  onOpenProfile,
  onOpenChangePassword,
  onLogout,
  variant = "header",
}: AdminUserMenuProps) {
  const t = useTranslations("AdminPage.header");
  const { isDark, toggleTheme } = useAdminTheme();

  const displayName = user?.name || user?.email || t("defaultAdminName");
  const displayRole = isSuperAdmin ? t("superAdminRole") : t("staffRole");
  const initial = displayName.charAt(0).toUpperCase();

  const items: AppMenuEntry[] = [
    {
      key: "profile",
      label: t("editProfile"),
      description: t("editProfileDesc"),
      icon: UserRoundPen,
      onSelect: onOpenProfile,
    },
    {
      key: "password",
      label: t("changePassword"),
      description: t("changePasswordDesc"),
      icon: KeyRound,
      onSelect: onOpenChangePassword,
    },
    { type: "separator", key: "sep-theme" },
    {
      key: "theme",
      label: t("theme"),
      description: isDark ? t("themeDarkDesc") : t("themeLightDesc"),
      icon: isDark ? Moon : Sun,
      closeOnClick: false,
      onSelect: toggleTheme,
      trailing: (
        <span
          aria-hidden
          className="inline-flex items-center gap-0.5 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 text-2xs font-medium"
        >
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors",
              !isDark ? "bg-white text-[#09090B] shadow-2xs" : "text-[#71717A]"
            )}
          >
            <Sun size={11} />
            {t("themeLight")}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors",
              isDark ? "bg-[#18181B] text-white shadow-2xs" : "text-[#71717A]"
            )}
          >
            <Moon size={11} />
            {t("themeDark")}
          </span>
        </span>
      ),
    },
    { type: "separator", key: "sep-logout" },
    {
      key: "logout",
      label: isLoggingOut ? t("loggingOut") : t("logout"),
      description: t("logoutDesc"),
      icon: LogOut,
      tone: "danger",
      disabled: isLoggingOut,
      onSelect: onLogout,
    },
  ];

  const isSidebar = variant === "sidebar";
  // Nút rộng (avatar + tên + email) dùng ở cả đáy menu trái lẫn góc trên phải
  const isWide = isSidebar || variant === "corner";

  // Ngăn kéo vaul khóa pointer-events của phần còn lại, menu portal ra body không bấm được → hiện thao tác trực tiếp
  if (variant === "drawer") {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={t("editProfile")}
            onClick={onOpenProfile}
            className={`${TRIGGER_FOCUS_CLASS} flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left`}
          >
            <UserAvatar src={user?.avatarUrl} alt={displayName} initial={initial} className="size-9" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-body font-semibold text-[#09090B]">{displayName}</span>
              <span className="block truncate text-xs text-[#71717A]">{user?.email || displayRole}</span>
            </span>
          </button>
          <button
            type="button"
            aria-label={t("changePassword")}
            onClick={onOpenChangePassword}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#71717A] outline-none transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            <KeyRound size={16} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            aria-label={t("theme")}
            onClick={toggleTheme}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#71717A] outline-none transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            {isDark ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />}
          </button>
          <button
            type="button"
            aria-label={isLoggingOut ? t("loggingOut") : t("logout")}
            disabled={isLoggingOut}
            onClick={onLogout}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-[#71717A] outline-none transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-[#18181B]/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOut size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppMenu
      tone="admin"
      width={isWide ? "trigger" : 300}
      // Nút tài khoản nằm đáy sidebar → menu mở lên trên
      side={isSidebar ? "top" : undefined}
      sideOffset={8}
      items={items}
      header={
        isWide ? (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B]">
              <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
              {t("sessionActive")}
            </span>
            <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#3F3F46]">
              {displayRole}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <UserAvatar src={user?.avatarUrl} alt={displayName} initial={initial} className="size-9" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-semibold text-[#09090B]">{displayName}</p>
                <span className="shrink-0 rounded-md bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                  {displayRole}
                </span>
              </div>
              <p className="truncate text-xs text-[#71717A]">{user?.email || "—"}</p>
            </div>
          </div>
        )
      }
      trigger={
        isWide ? (
          <button
            type="button"
            aria-label={t("accountMenu")}
            className={
              isSidebar
                ? `${TRIGGER_FOCUS_CLASS} flex w-full items-center gap-3 rounded-xl p-2 text-left`
                : // Góc trên phải: chính nút là thẻ nổi → menu (width="trigger") rộng đúng bằng thẻ, thẳng hai mép
                  "flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-3 text-left shadow-[0_12px_32px_-20px_rgba(9,9,11,0.18)] outline-none transition-colors hover:bg-[#FAFAFA] focus-visible:ring-2 focus-visible:ring-[#18181B]/15 data-popup-open:border-[#D4D4D8]"
            }
          >
            <UserAvatar src={user?.avatarUrl} alt={displayName} initial={initial} className="size-9" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-body font-semibold text-[#09090B]">{displayName}</span>
              <span className="block truncate text-xs text-[#71717A]">{user?.email || displayRole}</span>
            </span>
            {isSidebar ? (
              <ChevronsUpDown size={14} className="shrink-0 text-[#A1A1AA]" />
            ) : (
              <ChevronDown size={14} className="shrink-0 text-[#A1A1AA]" />
            )}
          </button>
        ) : (
          <button
            type="button"
            aria-label={t("accountMenu")}
            className={`${TRIGGER_FOCUS_CLASS} flex items-center gap-2.5 rounded-full p-1 md:rounded-xl md:pr-2`}
          >
            <UserAvatar src={user?.avatarUrl} alt={displayName} initial={initial} className="size-8" />
            <span className="hidden min-w-0 flex-col text-left leading-tight md:flex">
              <span className="max-w-[140px] truncate text-body font-semibold text-[#09090B]">{displayName}</span>
              <span className="text-2xs text-[#71717A]">{displayRole}</span>
            </span>
            <ChevronDown size={14} className="hidden text-[#A1A1AA] md:block" />
          </button>
        )
      }
    />
  );
}

function UserAvatar({
  src,
  alt,
  initial,
  className,
}: {
  src?: string | null;
  alt: string;
  initial: string;
  className?: string;
}) {
  return (
    <Avatar className={className}>
      <AvatarImage src={src ?? undefined} alt={alt} />
      <AvatarFallback className="bg-[#18181B] text-xs font-semibold text-white">{initial}</AvatarFallback>
    </Avatar>
  );
}

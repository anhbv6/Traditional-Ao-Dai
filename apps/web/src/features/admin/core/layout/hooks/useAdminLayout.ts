"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { useAdminSession, useAdminSessionCache } from "@/features/admin/core/session";
import { ADMIN_MODULE_ACCESS, canAccess } from "../../session/permissions";
import { findAdminModuleByPath, getAdminNavEntries } from "../utils/navigation";
import { executeAdminLogout } from "@/features/admin/core/auth";
import { type AdminAccountDialogMode, type AdminLayoutState } from "../types/header.types";
import { useAdminTheme } from "./useAdminTheme";

export function useAdminLayout(): AdminLayoutState {
  const router = useRouter();
  const pathname = usePathname();
  const tNav = useTranslations("AdminPage.nav");
  const [accountDialog, setAccountDialog] = useState<AdminAccountDialogMode>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Đồng bộ chủ đề sáng / tối riêng của khu quản trị ngay khi mount layout
  useAdminTheme();

  // 1. Kiểm tra trang đăng nhập
  const isLoginPage = Boolean(pathname?.includes("/admin/login"));

  // 2. Phiên quản trị lấy từ server (xác minh token + phiên + DB), không dùng localStorage hay cookie đọc bằng JS
  const { user, isLoading, isAdmin: isSuperAdmin } = useAdminSession({ force: !isLoginPage });
  const sessionCache = useAdminSessionCache();
  const currentRole = user?.role;

  // 3. Module hiện tại theo URL -> kiểm tra quyền (page ở server cũng chặn & chuyển về dashboard)
  const currentModule = findAdminModuleByPath(pathname);
  const isAccessDenied = Boolean(user && currentModule && !canAccess(user, ADMIN_MODULE_ACCESS[currentModule]));

  // 4. Danh sách menu đã được lọc theo ma trận quyền, gán active và dịch i18n
  const navLinks = getAdminNavEntries(pathname, user, (key) => tNav(key));

  // 5. Đăng xuất
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await executeAdminLogout();
      sessionCache.clear();
      router.push("/admin/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return {
    user,
    currentRole,
    isSuperAdmin,
    isLoginPage,
    isAccessDenied,
    isHydrated: !isLoading,
    isLoggingOut,
    navLinks,
    accountDialog,
    setAccountDialog,
    handleLogout,
  };
}

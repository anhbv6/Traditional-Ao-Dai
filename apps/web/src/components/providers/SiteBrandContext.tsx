"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { localizedSetting, type PublicStorefrontSettings } from "@repo/shared/storefront-settings";

const SiteSettingsContext = createContext<PublicStorefrontSettings["site"] | null>(null);

/**
 * Cung cấp cấu hình từ API cho những thành phần dùng chung trên trình duyệt.
 */
export function SiteBrandProvider({ settings, children }: { settings: PublicStorefrontSettings["site"] | null; children: ReactNode }) {
  return <SiteSettingsContext.Provider value={settings}>{children}</SiteSettingsContext.Provider>;
}

/** Đọc cấu hình đã tải cùng layout, hoặc null khi chưa có bản lưu. */
export function useStorefrontSettings() {
  return useContext(SiteSettingsContext);
}

/**
 * Trả về tên thương hiệu theo ngôn ngữ hiện tại; nếu DB chưa lưu thì dùng `fallback`.
 */
export function useSiteBrandName(fallback = ""): string {
  const brand = useStorefrontSettings()?.brand;
  const locale = useLocale();
  return (brand && localizedSetting(brand.nameVi, brand.nameEn, locale)) || fallback;
}

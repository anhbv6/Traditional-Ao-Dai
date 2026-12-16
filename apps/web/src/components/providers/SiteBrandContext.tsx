"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useLocale } from "next-intl";

export interface SiteBrandValue {
  nameVi: string;
  nameEn: string;
}

const SiteBrandContext = createContext<SiteBrandValue>({ nameVi: "", nameEn: "" });

/**
 * Cung cấp tên thương hiệu đọc từ DB (`StorefrontSettings`) cho mọi component client
 * (menu admin, header, footer, trang đăng nhập).
 */
export function SiteBrandProvider({ brand, children }: { brand: SiteBrandValue; children: ReactNode }) {
  return <SiteBrandContext.Provider value={brand}>{children}</SiteBrandContext.Provider>;
}

/**
 * Trả về tên thương hiệu theo ngôn ngữ hiện tại; nếu DB chưa lưu thì dùng `fallback`.
 */
export function useSiteBrandName(fallback = ""): string {
  const brand = useContext(SiteBrandContext);
  const locale = useLocale();
  const resolved = locale === "en" ? brand.nameEn || brand.nameVi : brand.nameVi || brand.nameEn;
  return resolved.trim() || fallback;
}

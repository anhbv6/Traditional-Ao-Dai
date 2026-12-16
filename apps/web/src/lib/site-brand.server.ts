import "server-only";
import { cache } from "react";
import { prisma } from "@repo/db";

export interface SiteBrandInfo {
  nameVi: string;
  nameEn: string;
}

const EMPTY_BRAND: SiteBrandInfo = { nameVi: "", nameEn: "" };

/**
 * Đọc tên thương hiệu (VI/EN) từ `StorefrontSettings(id = 1)` để đồng bộ đồng nhất trên menu, header,
 * footer và trang đăng nhập. Dùng React `cache` để tránh truy vấn lặp lại trong cùng một request.
 */
export const getSiteBrand = cache(async (): Promise<SiteBrandInfo> => {
  try {
    const row = await prisma.storefrontSettings.findUnique({
      where: { id: 1 },
      select: { settings: true },
    });
    if (!row?.settings || typeof row.settings !== "object" || Array.isArray(row.settings)) {
      return EMPTY_BRAND;
    }
    const brand = (row.settings as Record<string, unknown>).brand;
    if (!brand || typeof brand !== "object" || Array.isArray(brand)) {
      return EMPTY_BRAND;
    }
    const record = brand as Record<string, unknown>;
    return {
      nameVi: typeof record.nameVi === "string" ? record.nameVi.trim() : "",
      nameEn: typeof record.nameEn === "string" ? record.nameEn.trim() : "",
    };
  } catch {
    return EMPTY_BRAND;
  }
});

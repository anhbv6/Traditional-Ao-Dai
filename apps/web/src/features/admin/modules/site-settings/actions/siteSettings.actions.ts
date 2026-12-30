"use server";

import { revalidatePath, updateTag } from "next/cache";
import { STOREFRONT_SETTINGS_TAG } from "@/lib/storefront-settings.server";
import { z } from "zod";
import { type Prisma } from "@repo/db";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { parseActionInput } from "../../../core/server/actionInput";
import { recordAudit } from "../../../core/server/audit.server";
import { prisma } from "../../../core/server/db.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { fetchProvinceWards } from "../../shipping-payment/queries/provincesApi.server";
import { formatLocationAddress } from "../data/siteSettings.defaults";
import { saveSiteSettingsSchema } from "../schemas/siteSettings.schemas";
import { type SiteSettingsValue, type StoreLocation } from "../types/siteSettings.types";

const ACCESS = ADMIN_MODULE_ACCESS.siteSettings;
const REVALIDATE_URL = "/admin/settings/general";

const wardsInputSchema = z.object({
  apiCode: z.number().int().positive().max(999),
});

function diffSections(prev: SiteSettingsValue | null, next: SiteSettingsValue): string[] {
  if (!prev) return ["theme", "brand", "about", "social", "seo"];
  const keys = ["theme", "brand", "about", "social", "seo"] as const;
  return keys.filter((key) => JSON.stringify(prev[key]) !== JSON.stringify(next[key]));
}

/** Đảm bảo có đúng 1 cơ sở chính và đồng bộ trường tóm tắt `addressVi/En`, `workingHours`, `googleMapsUrl` */
function normalizeLocationsAndBrand(settings: SiteSettingsValue): SiteSettingsValue {
  const rawLocations = settings.brand.locations;
  if (rawLocations.length === 0) return settings;

  const primaryIndex = Math.max(
    0,
    rawLocations.findIndex((item) => item.isPrimary)
  );
  const locations: StoreLocation[] = rawLocations.map((item, index) => ({
    ...item,
    isPrimary: index === primaryIndex,
    isActive: index === primaryIndex ? true : item.isActive,
  }));
  const primary = locations[primaryIndex]!;
  const primaryAddressVi = formatLocationAddress(primary, "vi");
  const primaryAddressEn = formatLocationAddress(primary, "en");

  return {
    ...settings,
    brand: {
      ...settings.brand,
      locations,
      addressVi: primaryAddressVi || settings.brand.addressVi,
      addressEn: primaryAddressEn || settings.brand.addressEn,
      workingHoursVi: primary.workingHoursVi || settings.brand.workingHoursVi,
      workingHoursEn: primary.workingHoursEn || settings.brand.workingHoursEn,
      googleMapsUrl: primary.googleMapsUrl || settings.brand.googleMapsUrl,
    },
  };
}

/** Lấy danh sách Phường/Xã theo mã tỉnh từ provinces.open-api.vn v2 cho Cấu hình địa chỉ */
export async function getSiteLocationWardsAction(raw: z.input<typeof wardsInputSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(wardsInputSchema, raw);
  if (!input.success) return input;
  try {
    const wards = await fetchProvinceWards(input.data.apiCode);
    return { success: true as const, data: wards };
  } catch (error) {
    console.error("Không tải được danh sách phường/xã:", error);
    return { success: false as const, error: "PROVINCE_WARDS_LOAD_FAILED" };
  }
}

/**
 * Lưu cấu hình chung & giao diện storefront (chỉ Super Admin).
 * Kiểm tra `version` (optimistic locking) để tránh hai quản trị viên ghi đè mất thay đổi của nhau.
 */
export async function saveSiteSettingsAction(raw: z.input<typeof saveSiteSettingsSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(saveSiteSettingsSchema, raw);
  if (!parsed.success) return parsed;

  const { version } = parsed.data;
  const settings = normalizeLocationsAndBrand(parsed.data.settings);
  const actorName = auth.user.name || auth.user.email || auth.user.id;

  try {
    const jsonSettings = settings as unknown as Prisma.InputJsonValue;
    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.storefrontSettings.findUnique({ where: { id: 1 } });

      if (!existing) {
        if (version !== 0) return null;
        const created = await tx.storefrontSettings.create({
          data: {
            id: 1,
            version: 1,
            settings: jsonSettings,
            updatedBy: actorName,
          },
        });
        return { prev: null, updated: created };
      }

      if (existing.version !== version) return null;

      // Khóa lạc quan ngay trên WHERE id + version để tránh race condition khi 2 admin lưu đồng thời
      const matched = await tx.storefrontSettings.updateMany({
        where: { id: 1, version },
        data: {
          version: version + 1,
          settings: jsonSettings,
          updatedBy: actorName,
        },
      });
      if (matched.count === 0) return null;

      const updated = await tx.storefrontSettings.findUniqueOrThrow({ where: { id: 1 } });
      return { prev: existing.settings as unknown as SiteSettingsValue, updated };
    });

    if (!saved) {
      return { success: false as const, error: "SITE_SETTINGS_CONFLICT" };
    }

    const { prev, updated } = saved;
    const changedSections = diffSections(prev, settings);

    await recordAudit({
      actorId: auth.user.id,
      action: "STOREFRONT_SETTINGS_UPDATED",
      targetType: "STOREFRONT_SETTINGS",
      targetId: "1",
      metadata: {
        version: updated.version,
        changedSections,
        seasonTheme: settings.theme.seasonTheme,
        maintenanceMode: settings.seo.maintenanceMode,
        locationCount: settings.brand.locations.length,
      },
    });

    updateTag(STOREFRONT_SETTINGS_TAG);
    revalidatePath("/", "layout");
    revalidatePath(REVALIDATE_URL);
    revalidatePath("/[locale]/admin/settings/shipping-payment", "page");
    return {
      success: true as const,
      data: {
        version: updated.version,
        updatedAt: updated.updatedAt.toISOString(),
        updatedBy: updated.updatedBy,
      },
    };
  } catch (error) {
    console.error("Lỗi saveSiteSettingsAction:", error);
    return { success: false as const, error: "SITE_SETTINGS_SAVE_FAILED" };
  }
}

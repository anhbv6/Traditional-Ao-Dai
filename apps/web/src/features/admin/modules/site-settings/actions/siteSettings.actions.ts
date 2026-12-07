"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { parseActionInput } from "../../../core/server/actionInput";
import { recordAudit } from "../../../core/server/audit.server";
import { prisma } from "../../../core/server/db.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { saveSiteSettingsSchema } from "../schemas/siteSettings.schemas";
import { type SiteSettingsValue } from "../types/siteSettings.types";

const ACCESS = ADMIN_MODULE_ACCESS.siteSettings;
const REVALIDATE_URL = "/admin/settings/general";

function diffSections(prev: SiteSettingsValue | null, next: SiteSettingsValue): string[] {
  if (!prev) return ["theme", "brand", "social", "seo"];
  const keys = ["theme", "brand", "social", "seo"] as const;
  return keys.filter((key) => JSON.stringify(prev[key]) !== JSON.stringify(next[key]));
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

  const { version, settings } = parsed.data;
  const actorName = auth.user.name || auth.user.email || auth.user.id;

  try {
    const existing = await prisma.storefrontSettings.findUnique({ where: { id: 1 } });

    if (existing && existing.version !== version) {
      return { success: false as const, error: "SITE_SETTINGS_CONFLICT" };
    }
    if (!existing && version !== 0) {
      return { success: false as const, error: "SITE_SETTINGS_CONFLICT" };
    }

    const updated = existing
      ? await prisma.storefrontSettings.update({
          where: { id: 1 },
          data: {
            version: existing.version + 1,
            settings,
            updatedBy: actorName,
          },
        })
      : await prisma.storefrontSettings.create({
          data: {
            id: 1,
            version: 1,
            settings,
            updatedBy: actorName,
          },
        });

    const changedSections = diffSections(
      existing ? (existing.settings as unknown as SiteSettingsValue) : null,
      settings
    );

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
      },
    });

    revalidatePath(REVALIDATE_URL);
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

import { z } from "zod";
import { siteSettingsValueSchema } from "@repo/shared/storefront-settings";

export const saveSiteSettingsSchema = z.object({
  version: z.number().int().min(0),
  settings: siteSettingsValueSchema.refine((settings) => Boolean(settings.brand.nameVi), {
    message: "SITE_SETTINGS_BRAND_REQUIRED",
    path: ["brand", "nameVi"],
  }),
});

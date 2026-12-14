import { z } from "zod";
import { DEFAULT_CHRISTMAS_EVENT, DEFAULT_PRIMARY_LOCATION, DEFAULT_TET_EVENT } from "../data/siteSettings.defaults";
import { EFFECT_INTENSITIES, SEASON_THEMES } from "../types/siteSettings.types";

/** Chặn javascript: / data: XSS — chỉ nhận URL https://, http:// hoặc rỗng */
const safeExternalUrl = z
  .string()
  .trim()
  .max(500, "VALIDATION_ERROR")
  .refine((value) => !value || /^https?:\/\//i.test(value), "SITE_SETTINGS_URL_INVALID");

/** Đường dẫn nội bộ bắt đầu bằng / hoặc URL https:// */
const safeLinkUrl = z
  .string()
  .trim()
  .max(500, "VALIDATION_ERROR")
  .refine((value) => !value || value.startsWith("/") || /^https?:\/\//i.test(value), "SITE_SETTINGS_URL_INVALID");

const optionalImageUrl = z
  .string()
  .trim()
  .max(1000, "VALIDATION_ERROR")
  .nullable()
  .refine(
    (value) => !value || value.startsWith("/") || /^https?:\/\//i.test(value),
    "INVALID_IMAGE_URL"
  )
  .transform((value) => (value && value.length > 0 ? value : null));

const optionalIsoDate = z
  .string()
  .trim()
  .refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), "SITE_SETTINGS_DATE_INVALID");

/** Chuyển đổi giá trị chủ đề cũ (kèm sự kiện) sang 4 mùa thuần túy để tương thích dữ liệu đã lưu */
const LEGACY_SEASON_MAP: Record<string, string> = {
  SPRING_TET: "SPRING",
  WINTER_XMAS: "WINTER",
};

const seasonThemeSchema = z.preprocess(
  (value) => (typeof value === "string" && value in LEGACY_SEASON_MAP ? LEGACY_SEASON_MAP[value] : value),
  z.enum(SEASON_THEMES)
);

const seasonalEventSchema = z
  .object({
    enabled: z.boolean(),
    startDate: optionalIsoDate,
    endDate: optionalIsoDate,
    badgeVi: z.string().trim().max(60, "VALIDATION_ERROR"),
    badgeEn: z.string().trim().max(60, "VALIDATION_ERROR"),
    bannerVi: z.string().trim().max(240, "VALIDATION_ERROR"),
    bannerEn: z.string().trim().max(240, "VALIDATION_ERROR"),
    bannerLink: safeLinkUrl,
  })
  .refine((data) => !data.startDate || !data.endDate || data.startDate <= data.endDate, {
    message: "SITE_SETTINGS_SCHEDULE_INVALID",
    path: ["endDate"],
  });

const storeLocationSchema = z.object({
  id: z.string().trim().min(1, "VALIDATION_ERROR").max(80, "VALIDATION_ERROR"),
  nameVi: z.string().trim().max(120, "VALIDATION_ERROR"),
  nameEn: z.string().trim().max(120, "VALIDATION_ERROR"),
  isPrimary: z.boolean().default(false),
  isActive: z.boolean().default(true),
  provinceCode: z.string().trim().max(20, "VALIDATION_ERROR"),
  provinceName: z.string().trim().max(120, "VALIDATION_ERROR"),
  wardCode: z.number().int().positive().nullable().default(null),
  wardName: z.string().trim().max(120, "VALIDATION_ERROR"),
  streetVi: z.string().trim().max(200, "VALIDATION_ERROR"),
  streetEn: z.string().trim().max(200, "VALIDATION_ERROR"),
  hotline: z.string().trim().max(40, "VALIDATION_ERROR"),
  workingHoursVi: z.string().trim().max(120, "VALIDATION_ERROR"),
  workingHoursEn: z.string().trim().max(120, "VALIDATION_ERROR"),
  googleMapsUrl: safeExternalUrl,
});

export const siteSettingsValueSchema = z
  .object({
    theme: z.object({
      seasonTheme: seasonThemeSchema,
      seasonalEffectEnabled: z.boolean(),
      effectIntensity: z.enum(EFFECT_INTENSITIES),
      clickSparkEnabled: z.boolean(),
      allowDarkMode: z.boolean(),
      scheduleStart: optionalIsoDate,
      scheduleEnd: optionalIsoDate,
      announcementEnabled: z.boolean(),
      announcementVi: z.string().trim().max(240, "VALIDATION_ERROR"),
      announcementEn: z.string().trim().max(240, "VALIDATION_ERROR"),
      announcementLink: safeLinkUrl,
      tetEvent: seasonalEventSchema.default(() => ({ ...DEFAULT_TET_EVENT })),
      christmasEvent: seasonalEventSchema.default(() => ({ ...DEFAULT_CHRISTMAS_EVENT })),
    }),
    brand: z.object({
      nameVi: z.string().trim().min(1, "SITE_SETTINGS_BRAND_REQUIRED").max(80, "VALIDATION_ERROR"),
      nameEn: z.string().trim().max(80, "VALIDATION_ERROR"),
      taglineVi: z.string().trim().max(160, "VALIDATION_ERROR"),
      taglineEn: z.string().trim().max(160, "VALIDATION_ERROR"),
      footerSummaryVi: z.string().trim().max(400, "VALIDATION_ERROR"),
      footerSummaryEn: z.string().trim().max(400, "VALIDATION_ERROR"),
      logoLightUrl: optionalImageUrl,
      logoDarkUrl: optionalImageUrl,
      faviconUrl: optionalImageUrl,
      hotline: z.string().trim().max(40, "VALIDATION_ERROR"),
      supportEmail: z
        .string()
        .trim()
        .max(120, "VALIDATION_ERROR")
        .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "INVALID_EMAIL"),
      workingHoursVi: z.string().trim().max(120, "VALIDATION_ERROR"),
      workingHoursEn: z.string().trim().max(120, "VALIDATION_ERROR"),
      addressVi: z.string().trim().max(240, "VALIDATION_ERROR"),
      addressEn: z.string().trim().max(240, "VALIDATION_ERROR"),
      googleMapsUrl: safeExternalUrl,
      taxCode: z.string().trim().max(40, "VALIDATION_ERROR"),
      locations: z
        .array(storeLocationSchema)
        .max(50, "VALIDATION_ERROR")
        .default(() => [{ ...DEFAULT_PRIMARY_LOCATION }]),
    }),
    social: z.object({
      facebookUrl: safeExternalUrl,
      instagramUrl: safeExternalUrl,
      tiktokUrl: safeExternalUrl,
      youtubeUrl: safeExternalUrl,
      zaloUrl: safeExternalUrl,
      messengerUrl: safeExternalUrl,
      floatingChatEnabled: z.boolean(),
    }),
    seo: z.object({
      metaTitleVi: z.string().trim().max(120, "VALIDATION_ERROR"),
      metaTitleEn: z.string().trim().max(120, "VALIDATION_ERROR"),
      metaDescriptionVi: z.string().trim().max(320, "VALIDATION_ERROR"),
      metaDescriptionEn: z.string().trim().max(320, "VALIDATION_ERROR"),
      ogImageUrl: optionalImageUrl,
      maintenanceMode: z.boolean(),
      maintenanceMessageVi: z.string().trim().max(400, "VALIDATION_ERROR"),
      maintenanceMessageEn: z.string().trim().max(400, "VALIDATION_ERROR"),
    }),
  })
  .refine(
    (data) =>
      !data.theme.scheduleStart ||
      !data.theme.scheduleEnd ||
      data.theme.scheduleStart <= data.theme.scheduleEnd,
    { message: "SITE_SETTINGS_SCHEDULE_INVALID", path: ["theme", "scheduleEnd"] }
  )
  .refine(
    (data) => {
      const { seasonTheme, scheduleStart, scheduleEnd, tetEvent, christmasEvent } = data.theme;
      const event = seasonTheme === "SPRING" ? tetEvent : seasonTheme === "WINTER" ? christmasEvent : null;
      if (!event) return true;
      if (scheduleStart && event.startDate && event.startDate < scheduleStart) return false;
      if (scheduleEnd && event.endDate && event.endDate > scheduleEnd) return false;
      if (scheduleStart && event.endDate && event.endDate < scheduleStart) return false;
      if (scheduleEnd && event.startDate && event.startDate > scheduleEnd) return false;
      return true;
    },
    { message: "SITE_SETTINGS_SCHEDULE_INVALID", path: ["theme"] }
  );

export const saveSiteSettingsSchema = z.object({
  version: z.number().int().min(0),
  settings: siteSettingsValueSchema,
});

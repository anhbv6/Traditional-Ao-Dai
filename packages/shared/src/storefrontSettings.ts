import { z } from 'zod'

export const SEASON_THEMES = ['DEFAULT', 'SPRING', 'SUMMER', 'AUTUMN', 'WINTER'] as const
export type SeasonTheme = (typeof SEASON_THEMES)[number]
export type StorefrontSeason = SeasonTheme | 'TET' | 'CHRISTMAS'

export const EFFECT_INTENSITIES = ['LOW', 'MEDIUM', 'HIGH'] as const
export type EffectIntensity = (typeof EFFECT_INTENSITIES)[number]

export const EFFECT_DENSITIES: Record<EffectIntensity, number> = { LOW: 0.5, MEDIUM: 0.9, HIGH: 1.4 }

export interface SeasonalEventConfig {
  enabled: boolean
  startDate: string
  endDate: string
  badgeVi: string
  badgeEn: string
  bannerVi: string
  bannerEn: string
  bannerLink: string
}

export interface SiteThemeSettings {
  seasonTheme: SeasonTheme
  seasonalEffectEnabled: boolean
  effectIntensity: EffectIntensity
  clickSparkEnabled: boolean
  allowDarkMode: boolean
  scheduleStart: string
  scheduleEnd: string
  announcementEnabled: boolean
  announcementVi: string
  announcementEn: string
  announcementLink: string
  tetEvent: SeasonalEventConfig
  christmasEvent: SeasonalEventConfig
}

/** Một cơ sở / showroom của tiệm (hỗ trợ mở rộng nhiều chi nhánh) */
export interface StoreLocation {
  id: string
  nameVi: string
  nameEn: string
  /** Cơ sở chính (dùng làm địa chỉ hiển thị mặc định & nhận tại tiệm luôn hoạt động) */
  isPrimary: boolean
  /** Trạng thái hoạt động của cơ sở (cơ sở chính luôn là true) */
  isActive: boolean
  provinceCode: string
  provinceName: string
  wardCode: number | null
  wardName: string
  streetVi: string
  streetEn: string
  /** Hotline riêng của cơ sở (để trống = dùng hotline chung) */
  hotline: string
  workingHoursVi: string
  workingHoursEn: string
  googleMapsUrl: string
}

export interface SiteBrandSettings {
  nameVi: string
  nameEn: string
  taglineVi: string
  taglineEn: string
  footerSummaryVi: string
  footerSummaryEn: string
  logoLightUrl: string | null
  logoDarkUrl: string | null
  faviconUrl: string | null
  hotline: string
  supportEmail: string
  workingHoursVi: string
  workingHoursEn: string
  addressVi: string
  addressEn: string
  googleMapsUrl: string
  taxCode: string
  /** Danh sách cơ sở / cửa hàng (từ 1 cơ sở chính, có thể thêm nhiều chi nhánh) */
  locations: StoreLocation[]
}

export interface SiteSocialSettings {
  facebookUrl: string
  instagramUrl: string
  tiktokUrl: string
  youtubeUrl: string
  zaloUrl: string
  messengerUrl: string
  floatingChatEnabled: boolean
}

export interface SiteSeoOpsSettings {
  metaTitleVi: string
  metaTitleEn: string
  metaDescriptionVi: string
  metaDescriptionEn: string
  ogImageUrl: string | null
  maintenanceMode: boolean
  maintenanceMessageVi: string
  maintenanceMessageEn: string
}

export const MAX_ABOUT_GALLERY_ITEMS = 4

export interface SiteAboutGalleryItem {
  imageUrl: string
  captionVi: string
  captionEn: string
}

export interface SiteAboutSettings {
  imageUrl: string | null
  titleVi: string
  titleEn: string
  storyVi: string
  storyEn: string
  gallery: SiteAboutGalleryItem[]
}

export interface SiteSettingsValue {
  theme: SiteThemeSettings
  brand: SiteBrandSettings
  about: SiteAboutSettings
  social: SiteSocialSettings
  seo: SiteSeoOpsSettings
}

interface StorefrontAppearance {
  activeSeason: StorefrontSeason
  seasonEvent: (SeasonalEventConfig & { kind: 'TET' | 'CHRISTMAS'; active: boolean }) | null
}

export interface PublicStorefrontSettings {
  site: Omit<SiteSettingsValue, 'theme'> & { theme: SiteThemeSettings & StorefrontAppearance }
  siteVersion: number
}

const shopDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' })

/** Ưu tiên ngôn ngữ đang xem và dùng bản còn lại khi giá trị trống. */
export function localizedSetting(vi: string, en: string, locale: string): string {
  return locale === 'en' ? en || vi : vi || en
}

function isWithinSchedule(day: string, start: string, end: string): boolean {
  return (!start || day >= start) && (!end || day <= end)
}

/** Ghép sự kiện của mùa đã chọn và tính trạng thái theo ngày địa phương của tiệm. */
export function resolveStorefrontAppearance(theme: SiteThemeSettings, now = new Date()): StorefrontAppearance {
  const day = shopDateFormatter.format(now)
  const seasonActive = isWithinSchedule(day, theme.scheduleStart, theme.scheduleEnd)
  const event =
    theme.seasonTheme === 'SPRING'
      ? { ...theme.tetEvent, kind: 'TET' as const }
      : theme.seasonTheme === 'WINTER'
        ? { ...theme.christmasEvent, kind: 'CHRISTMAS' as const }
        : null
  const seasonEvent = event && {
    ...event,
    active: seasonActive && event.enabled && isWithinSchedule(day, event.startDate, event.endDate),
  }

  return {
    activeSeason: seasonEvent?.active ? seasonEvent.kind : seasonActive ? theme.seasonTheme : 'DEFAULT',
    seasonEvent,
  }
}

/** Lấy bảng màu hiện hành, tính lại cả khi cửa hàng mở qua ngày mới. */
export function resolveStorefrontSeason(theme: SiteThemeSettings, now = new Date()): StorefrontSeason {
  return resolveStorefrontAppearance(theme, now).activeSeason
}

export const DEFAULT_PRIMARY_LOCATION: StoreLocation = {
  id: 'loc-main',
  nameVi: '',
  nameEn: '',
  isPrimary: true,
  isActive: true,
  provinceCode: '',
  provinceName: '',
  wardCode: null,
  wardName: '',
  streetVi: '',
  streetEn: '',
  hotline: '',
  workingHoursVi: '',
  workingHoursEn: '',
  googleMapsUrl: '',
}

/** Ghép địa chỉ đầy đủ từ số nhà + phường/xã + tỉnh/thành */
export function formatLocationAddress(location: StoreLocation, lang: 'vi' | 'en' = 'vi'): string {
  const street = (
    lang === 'en' ? location.streetEn || location.streetVi : location.streetVi || location.streetEn
  ).trim()
  const parts = [street, location.wardName.trim(), location.provinceName.trim()].filter(Boolean)
  return parts.join(', ')
}

export const DEFAULT_TET_EVENT: SeasonalEventConfig = {
  enabled: false,
  startDate: '',
  endDate: '',
  badgeVi: '',
  badgeEn: '',
  bannerVi: '',
  bannerEn: '',
  bannerLink: '',
}

export const DEFAULT_CHRISTMAS_EVENT: SeasonalEventConfig = {
  enabled: false,
  startDate: '',
  endDate: '',
  badgeVi: '',
  badgeEn: '',
  bannerVi: '',
  bannerEn: '',
  bannerLink: '',
}

/** Giá trị khởi đầu rỗng cho cấu hình chung & giao diện khi DB chưa có bản ghi */
export function defaultSiteSettings(): SiteSettingsValue {
  return {
    theme: {
      seasonTheme: 'DEFAULT',
      seasonalEffectEnabled: false,
      effectIntensity: 'MEDIUM',
      clickSparkEnabled: false,
      allowDarkMode: true,
      scheduleStart: '',
      scheduleEnd: '',
      announcementEnabled: false,
      announcementVi: '',
      announcementEn: '',
      announcementLink: '',
      tetEvent: { ...DEFAULT_TET_EVENT },
      christmasEvent: { ...DEFAULT_CHRISTMAS_EVENT },
    },
    brand: {
      nameVi: '',
      nameEn: '',
      taglineVi: '',
      taglineEn: '',
      footerSummaryVi: '',
      footerSummaryEn: '',
      logoLightUrl: null,
      logoDarkUrl: null,
      faviconUrl: null,
      hotline: '',
      supportEmail: '',
      workingHoursVi: '',
      workingHoursEn: '',
      addressVi: '',
      addressEn: '',
      googleMapsUrl: '',
      taxCode: '',
      locations: [],
    },
    about: {
      imageUrl: null,
      titleVi: '',
      titleEn: '',
      storyVi: '',
      storyEn: '',
      gallery: [],
    },
    social: {
      facebookUrl: '',
      instagramUrl: '',
      tiktokUrl: '',
      youtubeUrl: '',
      zaloUrl: '',
      messengerUrl: '',
      floatingChatEnabled: false,
    },
    seo: {
      metaTitleVi: '',
      metaTitleEn: '',
      metaDescriptionVi: '',
      metaDescriptionEn: '',
      ogImageUrl: null,
      maintenanceMode: false,
      maintenanceMessageVi: '',
      maintenanceMessageEn: '',
    },
  }
}

/** Chặn javascript: / data: XSS — chỉ nhận URL https://, http:// hoặc rỗng */
const safeExternalUrl = z
  .string()
  .trim()
  .max(500, 'VALIDATION_ERROR')
  .refine((value) => !value || /^https?:\/\//i.test(value), 'SITE_SETTINGS_URL_INVALID')

function isInternalSettingsPath(value: string): boolean {
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !/\s/u.test(value)
}

/** Đường dẫn nội bộ bắt đầu bằng / hoặc URL HTTP(S). */
const safeLinkUrl = z
  .string()
  .trim()
  .max(500, 'VALIDATION_ERROR')
  .refine(
    (value) => !value || isInternalSettingsPath(value) || /^https?:\/\//i.test(value),
    'SITE_SETTINGS_URL_INVALID'
  )

const optionalImageUrl = z
  .string()
  .trim()
  .max(1000, 'VALIDATION_ERROR')
  .nullable()
  .refine((value) => !value || isInternalSettingsPath(value) || /^https?:\/\//i.test(value), 'INVALID_IMAGE_URL')
  .transform((value) => (value && value.length > 0 ? value : null))

const optionalIsoDate = z
  .string()
  .trim()
  .refine((value) => !value || z.iso.date().safeParse(value).success, 'SITE_SETTINGS_DATE_INVALID')

/** Chuyển đổi giá trị chủ đề cũ (kèm sự kiện) sang 4 mùa thuần túy để tương thích dữ liệu đã lưu */
const LEGACY_SEASON_MAP: Record<string, string> = {
  SPRING_TET: 'SPRING',
  WINTER_XMAS: 'WINTER',
}

const seasonThemeSchema = z.preprocess(
  (value) => (typeof value === 'string' && value in LEGACY_SEASON_MAP ? LEGACY_SEASON_MAP[value] : value),
  z.enum(SEASON_THEMES)
)

const seasonalEventSchema = z
  .object({
    enabled: z.boolean(),
    startDate: optionalIsoDate,
    endDate: optionalIsoDate,
    badgeVi: z.string().trim().max(60, 'VALIDATION_ERROR'),
    badgeEn: z.string().trim().max(60, 'VALIDATION_ERROR'),
    bannerVi: z.string().trim().max(240, 'VALIDATION_ERROR'),
    bannerEn: z.string().trim().max(240, 'VALIDATION_ERROR'),
    bannerLink: safeLinkUrl,
  })
  .refine((data) => !data.startDate || !data.endDate || data.startDate <= data.endDate, {
    message: 'SITE_SETTINGS_SCHEDULE_INVALID',
    path: ['endDate'],
  })

const storeLocationSchema = z.object({
  id: z.string().trim().min(1, 'VALIDATION_ERROR').max(80, 'VALIDATION_ERROR'),
  nameVi: z.string().trim().max(120, 'VALIDATION_ERROR'),
  nameEn: z.string().trim().max(120, 'VALIDATION_ERROR'),
  isPrimary: z.boolean().default(false),
  isActive: z.boolean().default(true),
  provinceCode: z.string().trim().max(20, 'VALIDATION_ERROR'),
  provinceName: z.string().trim().max(120, 'VALIDATION_ERROR'),
  wardCode: z.number().int().positive().nullable().default(null),
  wardName: z.string().trim().max(120, 'VALIDATION_ERROR'),
  streetVi: z.string().trim().max(200, 'VALIDATION_ERROR'),
  streetEn: z.string().trim().max(200, 'VALIDATION_ERROR'),
  hotline: z.string().trim().max(40, 'VALIDATION_ERROR'),
  workingHoursVi: z.string().trim().max(120, 'VALIDATION_ERROR'),
  workingHoursEn: z.string().trim().max(120, 'VALIDATION_ERROR'),
  googleMapsUrl: safeExternalUrl,
})

const aboutGalleryItemSchema = z.object({
  imageUrl: z
    .string()
    .trim()
    .min(1, 'VALIDATION_ERROR')
    .max(1000, 'VALIDATION_ERROR')
    .refine((value) => isInternalSettingsPath(value) || /^https?:\/\//i.test(value), 'INVALID_IMAGE_URL'),
  captionVi: z.string().trim().max(120, 'VALIDATION_ERROR').default(''),
  captionEn: z.string().trim().max(120, 'VALIDATION_ERROR').default(''),
})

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
      announcementVi: z.string().trim().max(240, 'VALIDATION_ERROR'),
      announcementEn: z.string().trim().max(240, 'VALIDATION_ERROR'),
      announcementLink: safeLinkUrl,
      tetEvent: seasonalEventSchema.default(() => ({ ...DEFAULT_TET_EVENT })),
      christmasEvent: seasonalEventSchema.default(() => ({ ...DEFAULT_CHRISTMAS_EVENT })),
    }),
    brand: z.object({
      nameVi: z.string().trim().max(80, 'VALIDATION_ERROR'),
      nameEn: z.string().trim().max(80, 'VALIDATION_ERROR'),
      taglineVi: z.string().trim().max(160, 'VALIDATION_ERROR'),
      taglineEn: z.string().trim().max(160, 'VALIDATION_ERROR'),
      footerSummaryVi: z.string().trim().max(400, 'VALIDATION_ERROR'),
      footerSummaryEn: z.string().trim().max(400, 'VALIDATION_ERROR'),
      logoLightUrl: optionalImageUrl,
      logoDarkUrl: optionalImageUrl,
      faviconUrl: optionalImageUrl,
      hotline: z.string().trim().max(40, 'VALIDATION_ERROR'),
      supportEmail: z
        .string()
        .trim()
        .max(120, 'VALIDATION_ERROR')
        .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'INVALID_EMAIL'),
      workingHoursVi: z.string().trim().max(120, 'VALIDATION_ERROR'),
      workingHoursEn: z.string().trim().max(120, 'VALIDATION_ERROR'),
      addressVi: z.string().trim().max(240, 'VALIDATION_ERROR'),
      addressEn: z.string().trim().max(240, 'VALIDATION_ERROR'),
      googleMapsUrl: safeExternalUrl,
      taxCode: z.string().trim().max(40, 'VALIDATION_ERROR'),
      locations: z
        .array(storeLocationSchema)
        .max(50, 'VALIDATION_ERROR')
        .default(() => []),
    }),
    about: z
      .object({
        imageUrl: optionalImageUrl,
        titleVi: z.string().trim().max(120, 'VALIDATION_ERROR'),
        titleEn: z.string().trim().max(120, 'VALIDATION_ERROR'),
        storyVi: z.string().trim().max(2000, 'VALIDATION_ERROR'),
        storyEn: z.string().trim().max(2000, 'VALIDATION_ERROR'),
        gallery: z
          .array(aboutGalleryItemSchema)
          .max(MAX_ABOUT_GALLERY_ITEMS, 'VALIDATION_ERROR')
          .default(() => []),
      })
      .default(() => ({
        imageUrl: null,
        titleVi: '',
        titleEn: '',
        storyVi: '',
        storyEn: '',
        gallery: [],
      })),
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
      metaTitleVi: z.string().trim().max(120, 'VALIDATION_ERROR'),
      metaTitleEn: z.string().trim().max(120, 'VALIDATION_ERROR'),
      metaDescriptionVi: z.string().trim().max(320, 'VALIDATION_ERROR'),
      metaDescriptionEn: z.string().trim().max(320, 'VALIDATION_ERROR'),
      ogImageUrl: optionalImageUrl,
      maintenanceMode: z.boolean(),
      maintenanceMessageVi: z.string().trim().max(400, 'VALIDATION_ERROR'),
      maintenanceMessageEn: z.string().trim().max(400, 'VALIDATION_ERROR'),
    }),
  })
  .refine(
    (data) =>
      !data.theme.scheduleStart || !data.theme.scheduleEnd || data.theme.scheduleStart <= data.theme.scheduleEnd,
    { message: 'SITE_SETTINGS_SCHEDULE_INVALID', path: ['theme', 'scheduleEnd'] }
  )

  .refine(
    (data) => {
      const { seasonTheme, scheduleStart, scheduleEnd, tetEvent, christmasEvent } = data.theme
      const event = seasonTheme === 'SPRING' ? tetEvent : seasonTheme === 'WINTER' ? christmasEvent : null
      if (!event) return true
      if (scheduleStart && event.startDate && event.startDate < scheduleStart) return false
      if (scheduleEnd && event.endDate && event.endDate > scheduleEnd) return false
      if (scheduleStart && event.endDate && event.endDate < scheduleStart) return false
      if (scheduleEnd && event.startDate && event.startDate > scheduleEnd) return false
      return true
    },
    { message: 'SITE_SETTINGS_SCHEDULE_INVALID', path: ['theme'] }
  )

function settingsRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function readSettingsSection<T>(schema: z.ZodType<T>, raw: unknown, fallback: T): T {
  const result = schema.safeParse({ ...settingsRecord(fallback), ...settingsRecord(raw) })
  return result.success ? result.data : fallback
}

/** Chuẩn hóa cấu hình cũ và chỉ giữ các trường có trong schema công khai. */
export function normalizeStorefrontSettings(raw: unknown): SiteSettingsValue {
  const defaults = defaultSiteSettings()
  const source = settingsRecord(raw)
  const brand = settingsRecord(source.brand)
  const about = settingsRecord(source.about)
  const theme = settingsRecord(source.theme)
  const gallery = Array.isArray(about.gallery)
    ? about.gallery.slice(0, MAX_ABOUT_GALLERY_ITEMS).flatMap((entry: unknown) => {
        const parsed = aboutGalleryItemSchema.safeParse(settingsRecord(entry))
        return parsed.success ? [parsed.data] : []
      })
    : []
  const locations = Array.isArray(brand.locations)
    ? brand.locations.slice(0, 50).flatMap((entry: unknown) => {
        const location = settingsRecord(entry)
        const parsed = storeLocationSchema.safeParse({ ...DEFAULT_PRIMARY_LOCATION, isPrimary: false, ...location })
        return parsed.success && typeof location.id === 'string' ? [parsed.data] : []
      })
    : []
  const schemas = siteSettingsValueSchema.shape
  const settings: SiteSettingsValue = {
    theme: readSettingsSection(
      schemas.theme,
      {
        ...theme,
        announcementLink: safeLinkUrl.safeParse(theme.announcementLink).data ?? defaults.theme.announcementLink,
        tetEvent: readSettingsSection(seasonalEventSchema, theme.tetEvent, DEFAULT_TET_EVENT),
        christmasEvent: readSettingsSection(seasonalEventSchema, theme.christmasEvent, DEFAULT_CHRISTMAS_EVENT),
      },
      defaults.theme
    ),
    brand: readSettingsSection(schemas.brand, { ...brand, locations }, defaults.brand),
    about: readSettingsSection(schemas.about, { ...about, gallery }, defaults.about),
    social: readSettingsSection(schemas.social, source.social, defaults.social),
    seo: readSettingsSection(schemas.seo, source.seo, defaults.seo),
  }

  if (
    !Array.isArray(brand.locations) &&
    (settings.brand.addressVi || settings.brand.addressEn || settings.brand.googleMapsUrl)
  ) {
    settings.brand.locations = [
      {
        ...DEFAULT_PRIMARY_LOCATION,
        streetVi: settings.brand.addressVi,
        streetEn: settings.brand.addressEn,
        workingHoursVi: settings.brand.workingHoursVi,
        workingHoursEn: settings.brand.workingHoursEn,
        googleMapsUrl: settings.brand.googleMapsUrl,
      },
    ]
  }
  return settings
}

/** Chỉ đưa các cơ sở đang hoạt động vào payload công khai. */
export function toPublicStorefrontSettings(raw: unknown, siteVersion: number, now = new Date()): PublicStorefrontSettings {
  const site = normalizeStorefrontSettings(raw)
  return {
    site: {
      ...site,
      theme: { ...site.theme, ...resolveStorefrontAppearance(site.theme, now) },
      brand: { ...site.brand, locations: site.brand.locations.filter((location) => location.isActive) },
    },
    siteVersion,
  }
}

export const SEASON_THEMES = ["DEFAULT", "SPRING", "SUMMER", "AUTUMN", "WINTER"] as const;
export type SeasonTheme = (typeof SEASON_THEMES)[number];

export const EFFECT_INTENSITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type EffectIntensity = (typeof EFFECT_INTENSITIES)[number];

export interface SeasonalEventConfig {
  enabled: boolean;
  startDate: string;
  endDate: string;
  badgeVi: string;
  badgeEn: string;
  bannerVi: string;
  bannerEn: string;
  bannerLink: string;
}

export interface SiteThemeSettings {
  seasonTheme: SeasonTheme;
  seasonalEffectEnabled: boolean;
  effectIntensity: EffectIntensity;
  clickSparkEnabled: boolean;
  allowDarkMode: boolean;
  scheduleStart: string;
  scheduleEnd: string;
  announcementEnabled: boolean;
  announcementVi: string;
  announcementEn: string;
  announcementLink: string;
  tetEvent: SeasonalEventConfig;
  christmasEvent: SeasonalEventConfig;
}

export interface SiteBrandSettings {
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  taglineEn: string;
  footerSummaryVi: string;
  footerSummaryEn: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  hotline: string;
  supportEmail: string;
  workingHoursVi: string;
  workingHoursEn: string;
  addressVi: string;
  addressEn: string;
  googleMapsUrl: string;
  taxCode: string;
}

export interface SiteSocialSettings {
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  zaloUrl: string;
  messengerUrl: string;
  floatingChatEnabled: boolean;
}

export interface SiteSeoOpsSettings {
  metaTitleVi: string;
  metaTitleEn: string;
  metaDescriptionVi: string;
  metaDescriptionEn: string;
  ogImageUrl: string | null;
  maintenanceMode: boolean;
  maintenanceMessageVi: string;
  maintenanceMessageEn: string;
}

export interface SiteSettingsValue {
  theme: SiteThemeSettings;
  brand: SiteBrandSettings;
  social: SiteSocialSettings;
  seo: SiteSeoOpsSettings;
}

/** Tóm tắt tài khoản ngân hàng đọc từ ShippingPaymentPolicy (chỉ hiển thị để tránh lệch nguồn sự thật) */
export interface LinkedBankSummary {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface SiteSettingsPageData {
  settings: SiteSettingsValue;
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  bankSummary: LinkedBankSummary | null;
}

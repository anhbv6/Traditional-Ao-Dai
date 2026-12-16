import { type SeasonalEventConfig, type SiteSettingsValue, type StoreLocation } from "../types/siteSettings.types";

export const DEFAULT_PRIMARY_LOCATION: StoreLocation = {
  id: "loc-main",
  nameVi: "",
  nameEn: "",
  isPrimary: true,
  isActive: true,
  provinceCode: "",
  provinceName: "",
  wardCode: null,
  wardName: "",
  streetVi: "",
  streetEn: "",
  hotline: "",
  workingHoursVi: "",
  workingHoursEn: "",
  googleMapsUrl: "",
};

/** Ghép địa chỉ đầy đủ từ số nhà + phường/xã + tỉnh/thành */
export function formatLocationAddress(location: StoreLocation, lang: "vi" | "en" = "vi"): string {
  const street = (lang === "en" ? location.streetEn || location.streetVi : location.streetVi || location.streetEn).trim();
  const parts = [street, location.wardName.trim(), location.provinceName.trim()].filter(Boolean);
  return parts.join(", ");
}

export const DEFAULT_TET_EVENT: SeasonalEventConfig = {
  enabled: false,
  startDate: "",
  endDate: "",
  badgeVi: "",
  badgeEn: "",
  bannerVi: "",
  bannerEn: "",
  bannerLink: "",
};

export const DEFAULT_CHRISTMAS_EVENT: SeasonalEventConfig = {
  enabled: false,
  startDate: "",
  endDate: "",
  badgeVi: "",
  badgeEn: "",
  bannerVi: "",
  bannerEn: "",
  bannerLink: "",
};

/** Giá trị khởi đầu rỗng cho cấu hình chung & giao diện khi DB chưa có bản ghi */
export function defaultSiteSettings(): SiteSettingsValue {
  return {
    theme: {
      seasonTheme: "DEFAULT",
      seasonalEffectEnabled: false,
      effectIntensity: "MEDIUM",
      clickSparkEnabled: false,
      allowDarkMode: true,
      scheduleStart: "",
      scheduleEnd: "",
      announcementEnabled: false,
      announcementVi: "",
      announcementEn: "",
      announcementLink: "",
      tetEvent: { ...DEFAULT_TET_EVENT },
      christmasEvent: { ...DEFAULT_CHRISTMAS_EVENT },
    },
    brand: {
      nameVi: "",
      nameEn: "",
      taglineVi: "",
      taglineEn: "",
      footerSummaryVi: "",
      footerSummaryEn: "",
      logoLightUrl: null,
      logoDarkUrl: null,
      faviconUrl: null,
      hotline: "",
      supportEmail: "",
      workingHoursVi: "",
      workingHoursEn: "",
      addressVi: "",
      addressEn: "",
      googleMapsUrl: "",
      taxCode: "",
      locations: [],
    },
    social: {
      facebookUrl: "",
      instagramUrl: "",
      tiktokUrl: "",
      youtubeUrl: "",
      zaloUrl: "",
      messengerUrl: "",
      floatingChatEnabled: false,
    },
    seo: {
      metaTitleVi: "",
      metaTitleEn: "",
      metaDescriptionVi: "",
      metaDescriptionEn: "",
      ogImageUrl: null,
      maintenanceMode: false,
      maintenanceMessageVi: "",
      maintenanceMessageEn: "",
    },
  };
}

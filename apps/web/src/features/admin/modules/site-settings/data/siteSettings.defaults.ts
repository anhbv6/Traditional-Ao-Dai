import { type SeasonalEventConfig, type SiteSettingsValue, type StoreLocation } from "../types/siteSettings.types";

export const DEFAULT_PRIMARY_LOCATION: StoreLocation = {
  id: "loc-main",
  nameVi: "Showroom chính",
  nameEn: "Main Atelier",
  isPrimary: true,
  isActive: true,
  provinceCode: "HCM",
  provinceName: "TP. Hồ Chí Minh",
  wardCode: null,
  wardName: "",
  streetVi: "Số 18 Đường Lụa",
  streetEn: "18 Silk Street",
  hotline: "",
  workingHoursVi: "09:00 – 20:00 (Thứ 2 – Chủ Nhật)",
  workingHoursEn: "09:00 – 20:00 (Mon – Sun)",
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
  badgeVi: "Chào Xuân · Tết",
  badgeEn: "Lunar New Year",
  bannerVi: "Chúc Mừng Năm Mới — Ưu đãi áo dài du xuân & nhận đơn may đo sớm.",
  bannerEn: "Happy Lunar New Year — Spring áo dài offers & early bespoke orders.",
  bannerLink: "/collections",
};

export const DEFAULT_CHRISTMAS_EVENT: SeasonalEventConfig = {
  enabled: false,
  startDate: "",
  endDate: "",
  badgeVi: "Mùa Giáng sinh",
  badgeEn: "Christmas Season",
  bannerVi: "Giáng sinh an lành — Tặng hộp quà thủ công cho mọi đơn áo dài.",
  bannerEn: "Season's Greetings — Complimentary artisan gift box on all áo dài orders.",
  bannerLink: "/collections",
};

/** Giá trị khởi đầu cho cấu hình chung & giao diện Thiên Canh khi DB chưa có bản ghi */
export function defaultSiteSettings(): SiteSettingsValue {
  return {
    theme: {
      seasonTheme: "DEFAULT",
      seasonalEffectEnabled: true,
      effectIntensity: "MEDIUM",
      clickSparkEnabled: true,
      allowDarkMode: true,
      scheduleStart: "",
      scheduleEnd: "",
      announcementEnabled: false,
      announcementVi: "Miễn phí vận chuyển cho đơn áo dài may đo & đơn từ 2.000.000₫.",
      announcementEn: "Complimentary shipping on bespoke áo dài & orders from 2,000,000₫.",
      announcementLink: "/collections",
      tetEvent: { ...DEFAULT_TET_EVENT },
      christmasEvent: { ...DEFAULT_CHRISTMAS_EVENT },
    },
    brand: {
      nameVi: "Thiên Canh",
      nameEn: "Thiên Canh Atelier",
      taglineVi: "Áo dài thủ công từ tơ lụa vùng cao Tây Bắc",
      taglineEn: "Handcrafted áo dài from Northwest highland silk",
      footerSummaryVi: "Gìn giữ phom dáng truyền thống cùng chất liệu dệt tay tỉ mỉ trong từng đường kim.",
      footerSummaryEn: "Preserving traditional silhouettes with handwoven textiles crafted stitch by stitch.",
      logoLightUrl: null,
      logoDarkUrl: null,
      faviconUrl: null,
      hotline: "0909 123 456",
      supportEmail: "chamsoctiem@tiemthiencanh.vn",
      workingHoursVi: "09:00 – 20:00 (Thứ 2 – Chủ Nhật)",
      workingHoursEn: "09:00 – 20:00 (Mon – Sun)",
      addressVi: "Số 18 Đường Lụa, Quận 1, TP. Hồ Chí Minh",
      addressEn: "18 Silk Street, District 1, Ho Chi Minh City",
      googleMapsUrl: "",
      taxCode: "",
      locations: [{ ...DEFAULT_PRIMARY_LOCATION }],
    },
    social: {
      facebookUrl: "",
      instagramUrl: "",
      tiktokUrl: "",
      youtubeUrl: "",
      zaloUrl: "",
      messengerUrl: "",
      floatingChatEnabled: true,
    },
    seo: {
      metaTitleVi: "Thiên Canh — Áo Dài Truyền Thống & May Đo Theo Số Đo",
      metaTitleEn: "Thiên Canh — Traditional & Bespoke Áo Dài",
      metaDescriptionVi: "Tiệm áo dài thủ công Thiên Canh chuyên may đo theo số đo, lụa tơ tằm và thổ cẩm vùng cao Tây Bắc.",
      metaDescriptionEn: "Thiên Canh artisanal áo dài atelier crafting bespoke garments from Northwest highland silk.",
      ogImageUrl: null,
      maintenanceMode: false,
      maintenanceMessageVi: "Thiên Canh đang bảo trì ngắn để nâng cấp trải nghiệm. Rất mong quý khách quay lại sau ít phút.",
      maintenanceMessageEn: "Thiên Canh is briefly undergoing maintenance. Please check back in a few minutes.",
    },
  };
}

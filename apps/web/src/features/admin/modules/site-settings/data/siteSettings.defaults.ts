import { type SiteSettingsValue } from "../types/siteSettings.types";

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

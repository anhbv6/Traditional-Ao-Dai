"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  ChevronRight,
  Flower2,
  Gift,
  Leaf,
  MapPin,
  Megaphone,
  Moon,
  Palette,
  Search,
  SlidersHorizontal,
  Snowflake,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { AdminCheckbox, AdminTooltip } from "@/features/admin/core/ui";
import { ChristmasSnow } from "@/components/effects/ChristmasSnow";
import { DriftingSeeds } from "@/components/effects/DriftingSeeds";
import { SummerSunlight } from "@/components/effects/SummerSunlight";
import { FallingLeaves } from "@/components/effects/FallingLeaves";
import { FallingPetals } from "@/components/effects/FallingPetals";
import { FallingSnow } from "@/components/effects/FallingSnow";
import { TetBlossoms } from "@/components/effects/TetBlossoms";
import {
  type EffectIntensity,
  type SeasonTheme,
  type SiteProvinceOption,
  type SiteSettingsValue,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";
import { formatLocationAddress } from "../../data/siteSettings.defaults";
import { AboutPageDialog } from "../dialog/AboutPageDialog";
import { AdvancedOptionsDialog } from "../dialog/AdvancedOptionsDialog";
import { AnnouncementBarDialog } from "../dialog/AnnouncementBarDialog";
import { ContactShowroomDialog } from "../dialog/ContactShowroomDialog";
import { SeasonalEventDialog } from "../dialog/SeasonalEventDialog";
import { SeoDefaultDialog } from "../dialog/SeoDefaultDialog";

const INTENSITY_DENSITY: Record<EffectIntensity, number> = {
  LOW: 0.5,
  MEDIUM: 0.9,
  HIGH: 1.4,
};

type ActiveDialog = "contact" | "about" | "advanced" | "announcement" | "seo" | "tetEvent" | "christmasEvent" | null;

interface PreviewPalette {
  icon: typeof Palette;
  bg: string;
  surface: string;
  bar: string;
  accent: string;
  text: string;
  muted: string;
  border: string;
  badgeBg: string;
}

const PREVIEW_PALETTE: Record<SeasonTheme, PreviewPalette> = {
  DEFAULT: {
    icon: Palette,
    bg: "#FAF7F5",
    surface: "rgba(255, 255, 255, 0.72)",
    bar: "#800020",
    accent: "#800020",
    text: "#2A2525",
    muted: "#706565",
    border: "#E2D9D2",
    badgeBg: "rgba(128, 0, 32, 0.1)",
  },
  SPRING: {
    icon: Flower2,
    bg: "#FCF9F8",
    surface: "rgba(255, 255, 255, 0.78)",
    bar: "#9E3B52",
    accent: "#8E3047",
    text: "#33262A",
    muted: "#766268",
    border: "#E9DADE",
    badgeBg: "rgba(158, 59, 82, 0.1)",
  },
  SUMMER: {
    icon: Sun,
    bg: "#FCFBF8",
    surface: "rgba(255, 255, 255, 0.8)",
    bar: "#AD5314",
    accent: "#9C4911",
    text: "#2B2118",
    muted: "#6E6053",
    border: "#E8DFD3",
    badgeBg: "rgba(173, 83, 20, 0.1)",
  },
  AUTUMN: {
    icon: Leaf,
    bg: "#FAF5EE",
    surface: "rgba(255, 255, 255, 0.76)",
    bar: "#9A3412",
    accent: "#7C2D12",
    text: "#33231A",
    muted: "#785B4A",
    border: "#E9D9C8",
    badgeBg: "rgba(154, 52, 18, 0.1)",
  },
  WINTER: {
    icon: Snowflake,
    bg: "#FAF9F6",
    surface: "rgba(255, 255, 255, 0.82)",
    bar: "#25344F",
    accent: "#1F2C44",
    text: "#232326",
    muted: "#69686D",
    border: "#E2DFD7",
    badgeBg: "rgba(37, 52, 79, 0.1)",
  },
};

/** Bảng màu riêng khi bật sự kiện lễ hội (Tết đỏ son tươi + vàng kim, Giáng Sinh xanh thông + nút đỏ nhung) */
const EVENT_PREVIEW_PALETTE: Record<"tet" | "christmas", PreviewPalette> = {
  tet: {
    icon: Flower2,
    bg: "#FFFBF4",
    surface: "rgba(255, 255, 255, 0.8)",
    bar: "#C8102E",
    accent: "#B3121E",
    text: "#2D1914",
    muted: "#785B50",
    border: "#ECD9BC",
    badgeBg: "rgba(200, 16, 46, 0.11)",
  },
  christmas: {
    icon: Gift,
    bg: "#F2F7F4",
    surface: "rgba(255, 255, 255, 0.84)",
    bar: "#C41E3A",
    accent: "#165B40",
    text: "#182E23",
    muted: "#4D6B5B",
    border: "#C8DDD0",
    badgeBg: "rgba(196, 30, 58, 0.1)",
  },
};

/** Bảng màu Dark Mode khớp token thực tế của storefront trong globals.css (chỉ dùng cho khung xem trước) */
const PREVIEW_DARK_PALETTE: Record<SeasonTheme, PreviewPalette> = {
  DEFAULT: {
    icon: Palette,
    bg: "#191718",
    surface: "rgba(35, 32, 33, 0.86)",
    bar: "#A62644",
    accent: "#F2D3D6",
    text: "#F4EFEA",
    muted: "#B2A8AA",
    border: "#3B3537",
    badgeBg: "rgba(166, 38, 68, 0.28)",
  },
  SPRING: {
    icon: Flower2,
    bg: "#1A1618",
    surface: "rgba(36, 31, 33, 0.86)",
    bar: "#B54360",
    accent: "#F7D4DC",
    text: "#F5EFF1",
    muted: "#B5A3A9",
    border: "#3E3438",
    badgeBg: "rgba(181, 67, 96, 0.26)",
  },
  SUMMER: {
    icon: Sun,
    bg: "#181715",
    surface: "rgba(34, 32, 29, 0.86)",
    bar: "#B85E17",
    accent: "#F5DCAC",
    text: "#F5F1EB",
    muted: "#B0A89E",
    border: "#3A3630",
    badgeBg: "rgba(184, 94, 23, 0.28)",
  },
  AUTUMN: {
    icon: Leaf,
    bg: "#1A1512",
    surface: "rgba(37, 30, 26, 0.86)",
    bar: "#B44822",
    accent: "#F4CEB2",
    text: "#F5EFE9",
    muted: "#B39F91",
    border: "#40342C",
    badgeBg: "rgba(180, 72, 34, 0.28)",
  },
  WINTER: {
    icon: Snowflake,
    bg: "#16171A",
    surface: "rgba(32, 34, 39, 0.86)",
    bar: "#3B527A",
    accent: "#F3E8D6",
    text: "#F7F4EE",
    muted: "#B5B0A8",
    border: "#3A3D45",
    badgeBg: "rgba(59, 82, 122, 0.3)",
  },
};

const EVENT_PREVIEW_DARK_PALETTE: Record<"tet" | "christmas", PreviewPalette> = {
  tet: {
    icon: Flower2,
    bg: "#1E1012",
    surface: "rgba(40, 22, 25, 0.86)",
    bar: "#BC2432",
    accent: "#F6ECD8",
    text: "#F6F1EA",
    muted: "#BAA8A6",
    border: "#4A2C31",
    badgeBg: "rgba(188, 36, 50, 0.28)",
  },
  christmas: {
    icon: Gift,
    bg: "#11241B",
    surface: "rgba(24, 50, 38, 0.86)",
    bar: "#D12640",
    accent: "#F7F2E7",
    text: "#F4F8F5",
    muted: "#A7C2B3",
    border: "#2F5744",
    badgeBg: "rgba(209, 38, 64, 0.28)",
  },
};

/** Họa tiết trang trí nhỏ gọn ở hai mép đầu & cuối dải Sự kiện (hoa mai Tết · sao tuyết Giáng sinh) kèm đoạn kẻ ngắn */
function RibbonEndOrnament({
  variant,
  side,
}: {
  variant: "tet" | "christmas";
  side: "left" | "right";
}) {
  const isRight = side === "right";
  const lineGradient = isRight
    ? "linear-gradient(90deg, transparent 0%, currentColor 100%)"
    : "linear-gradient(90deg, currentColor 0%, transparent 100%)";

  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center gap-1.5 opacity-85"
      style={{ flexDirection: isRight ? "row-reverse" : "row" }}
    >
      {variant === "tet" ? (
        /* Nụ hoa mai 5 cánh vàng son */
        <svg viewBox="0 0 16 16" className="size-3 shrink-0" fill="none">
          <circle cx="8" cy="4.2" r="2.1" fill="#FDE68A" />
          <circle cx="11.6" cy="6.8" r="2.1" fill="#FDE68A" />
          <circle cx="10.2" cy="11.1" r="2.1" fill="#FDE68A" />
          <circle cx="5.8" cy="11.1" r="2.1" fill="#FDE68A" />
          <circle cx="4.4" cy="6.8" r="2.1" fill="#FDE68A" />
          <circle cx="8" cy="8" r="1.4" fill="#B91C1C" />
        </svg>
      ) : (
        /* Ngôi sao tuyết ánh champagne điểm nhụy đỏ nhung */
        <svg viewBox="0 0 16 16" className="size-3 shrink-0" fill="none">
          <path
            d="M8 1.5L9.3 6.2L14 8L9.3 9.8L8 14.5L6.7 9.8L2 8L6.7 6.2L8 1.5Z"
            fill="#F6D8A8"
          />
          <circle cx="8" cy="8" r="1.2" fill="#C41E3A" />
        </svg>
      )}
      <span className="h-px w-5 opacity-60" style={{ backgroundImage: lineGradient }} />
    </span>
  );
}

function PreviewOptionRow({
  icon: Icon,
  label,
  description,
  borderColor,
  mutedColor,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  description: string;
  borderColor: string;
  mutedColor: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-black/[0.04] focus-visible:bg-black/[0.04]"
    >
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full border bg-white/80"
        style={{ borderColor, color: mutedColor }}
      >
        <Icon size={15} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block truncate text-xs" style={{ color: mutedColor }}>
          {description}
        </span>
      </span>
      <ChevronRight
        size={16}
        aria-hidden
        className="shrink-0 opacity-60 transition-opacity group-hover:opacity-100"
      />
    </button>
  );
}

/**
 * Cột phải tích hợp:
 * - Tự đổi nền, viền, thanh nhấn và chữ theo chủ đề mùa đang chọn (live theme preview).
 * - Gồm xem trước đầu trang & liên hệ, 3 mục Tùy chọn mở dialog (Tùy chọn nâng cao, Mạng xã hội & kênh tư vấn,
 *   Thanh thông báo đầu trang) và Thông tin chung (trạng thái, phiên bản).
 */
export function SiteSettingsPreview({
  settings,
  savedSettings,
  provinces,
  savingDialog,
  onThemeChange,
  onSaveDialog,
}: {
  settings: SiteSettingsValue;
  savedSettings: SiteSettingsValue;
  provinces: SiteProvinceOption[];
  savingDialog: boolean;
  onThemeChange: (patch: Partial<SiteThemeSettings>) => void;
  onSaveDialog: (updater: (base: SiteSettingsValue) => SiteSettingsValue) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [darkPreview, setDarkPreview] = useState(false);
  const isDarkStage = settings.theme.allowDarkMode && darkPreview;
  const logoUrl = (isDarkStage ? settings.brand.logoDarkUrl : null) || settings.brand.logoLightUrl || "/logo.png";
  const activeSeasonEvent =
    settings.theme.seasonTheme === "SPRING"
      ? { kind: "tet" as const, config: settings.theme.tetEvent, dialog: "tetEvent" as const, icon: Flower2 }
      : settings.theme.seasonTheme === "WINTER"
        ? { kind: "christmas" as const, config: settings.theme.christmasEvent, dialog: "christmasEvent" as const, icon: Gift }
        : null;

  const palette = activeSeasonEvent?.config.enabled
    ? EVENT_PREVIEW_PALETTE[activeSeasonEvent.kind]
    : PREVIEW_PALETTE[settings.theme.seasonTheme];
  const stagePalette = isDarkStage
    ? activeSeasonEvent?.config.enabled
      ? EVENT_PREVIEW_DARK_PALETTE[activeSeasonEvent.kind]
      : PREVIEW_DARK_PALETTE[settings.theme.seasonTheme]
    : palette;
  const SeasonIcon = palette.icon;
  const effectDensity = INTENSITY_DENSITY[settings.theme.effectIntensity];
  const showSeasonalEffect = settings.theme.seasonalEffectEnabled;

  const advancedStates = [
    settings.theme.clickSparkEnabled,
    settings.theme.seasonalEffectEnabled,
    settings.theme.allowDarkMode,
    settings.theme.announcementEnabled,
    settings.social.floatingChatEnabled,
    settings.seo.maintenanceMode,
  ];
  const activeAdvancedCount = advancedStates.filter(Boolean).length;
  const advancedTotal = advancedStates.length;

  const socialUrls = [
    settings.social.facebookUrl,
    settings.social.instagramUrl,
    settings.social.tiktokUrl,
    settings.social.youtubeUrl,
    settings.social.zaloUrl,
    settings.social.messengerUrl,
  ];
  const linkedSocialCount = socialUrls.filter((url) => url.trim().length > 0).length;

  const locations = settings.brand.locations;
  const activeLocations = locations.filter((item) => item.isPrimary || item.isActive);
  const primaryLocation = locations.find((item) => item.isPrimary) ?? locations[0] ?? null;
  const primaryAddress = (primaryLocation ? formatLocationAddress(primaryLocation, "vi") : "") || settings.brand.addressVi;
  const baseContactSummary =
    activeLocations.length > 1
      ? t("options.locationsSummary", { count: activeLocations.length, primary: primaryLocation?.provinceName || primaryAddress || "—" })
      : [settings.brand.hotline, primaryAddress].filter((item) => item.trim().length > 0).join(" · ") ||
        settings.brand.supportEmail.trim() ||
        "";
  const socialPart =
    linkedSocialCount > 0 ? t("options.socialSummary", { count: linkedSocialCount, total: socialUrls.length }) : "";
  const contactSummary =
    [baseContactSummary, socialPart].filter(Boolean).join(" · ") || t("options.contactEmpty");

  const announcementSummary = settings.theme.announcementEnabled
    ? settings.theme.announcementVi.trim() || t("options.announcementEnabledEmpty")
    : t("options.announcementDisabled");

  const seoSummary = settings.seo.metaTitleVi.trim() || t("options.seoEmpty");

  const aboutParts = [
    settings.about.titleVi.trim() || settings.about.storyVi.trim(),
    settings.about.gallery.length > 0 ? t("options.aboutGalleryCount", { count: settings.about.gallery.length }) : "",
  ].filter(Boolean);
  const aboutSummary =
    aboutParts.join(" · ") || (settings.about.imageUrl ? t("options.aboutCustomImageOnly") : t("options.aboutEmpty"));

  const formatIsoVi = (day: string) => (day ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : "");

  const formatEventSummary = (cfg: SiteThemeSettings["tetEvent"]) => {
    if (!cfg.enabled) return t("events.statusDisabled");
    if (cfg.startDate && cfg.endDate) {
      return t("events.statusScheduled", { start: formatIsoVi(cfg.startDate), end: formatIsoVi(cfg.endDate) });
    }
    return t("events.statusEnabled");
  };

  const showAnnouncementRibbon = settings.theme.announcementEnabled;
  const showEventRibbon = Boolean(activeSeasonEvent?.config.enabled);

  const scheduleRangeLabel =
    settings.theme.scheduleStart || settings.theme.scheduleEnd
      ? `${formatIsoVi(settings.theme.scheduleStart) || "…"} → ${formatIsoVi(settings.theme.scheduleEnd) || "…"}`
      : null;

  const eventBadgeText = activeSeasonEvent?.config.enabled ? activeSeasonEvent.config.badgeVi.trim() : "";

  return (
    <>
      <section
        className="relative overflow-hidden rounded-xl border shadow-2xs transition-colors duration-300"
        style={{
          backgroundColor: palette.bg,
          borderColor: palette.border,
          color: palette.text,
        }}
      >
        {/* Dải băng xem trước mượt mà có họa tiết trang trí hai đầu dây */}
        <div aria-hidden className="relative z-20">
          <AnimatePresence initial={false}>
            {showAnnouncementRibbon && (
              <motion.div
                key="announcement-ribbon"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div
                  className="relative flex items-center justify-between gap-2 border-b border-dashed px-3.5 py-1.5 text-[11px] transition-colors duration-300"
                  style={{
                    backgroundColor: stagePalette.surface,
                    borderColor: stagePalette.border,
                    color: stagePalette.text,
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="grid size-4 shrink-0 place-items-center rounded-full"
                      style={{ backgroundColor: stagePalette.badgeBg, color: stagePalette.accent }}
                    >
                      <Megaphone size={10} />
                    </span>
                    <span className="truncate font-medium">
                      {settings.theme.announcementVi.trim() || t("theme.announcementTitle")}
                    </span>
                  </span>
                  <ArrowUpRight size={12} className="shrink-0 opacity-50" style={{ color: stagePalette.accent }} />
                </div>
              </motion.div>
            )}
            {showEventRibbon && activeSeasonEvent && (
              <motion.div
                key={`event-ribbon-${activeSeasonEvent.kind}`}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div
                  className="relative flex items-center gap-2.5 overflow-hidden px-3 py-1.5 text-[11px] font-medium tracking-[0.02em] text-[#FDECC8]"
                  style={{
                    backgroundImage:
                      activeSeasonEvent.kind === "tet"
                        ? "linear-gradient(90deg, #8A1616 0%, #B32020 50%, #8A1616 100%)"
                        : "linear-gradient(90deg, #14382E 0%, #1F5445 50%, #14382E 100%)",
                    borderTop: showAnnouncementRibbon ? "1px solid rgba(253, 236, 200, 0.22)" : undefined,
                    boxShadow: "inset 0 -1px 0 rgba(253, 236, 200, 0.22)",
                  }}
                >
                  {/* Vệt ánh vàng lụa lướt nhẹ định kỳ */}
                  <span
                    className="pointer-events-none absolute inset-y-0 w-1/3 animate-[shimmer-sweep_6.5s_ease-in-out_infinite] opacity-20"
                    style={{
                      backgroundImage: "linear-gradient(90deg, transparent, #FDECC8, transparent)",
                    }}
                  />
                  <RibbonEndOrnament variant={activeSeasonEvent.kind} side="left" />
                  <span className="relative z-10 min-w-0 flex-1 truncate text-center">
                    {activeSeasonEvent.config.bannerVi.trim() ||
                      activeSeasonEvent.config.badgeVi.trim() ||
                      t(`events.${activeSeasonEvent.kind}.title`)}
                  </span>
                  <RibbonEndOrnament variant={activeSeasonEvent.kind} side="right" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Khối xem trước chủ đề: tên thương hiệu, tag chủ đề, mini-hero, bảng màu & xem thử Sáng/Tối */}
        <div
          className="relative overflow-hidden px-5 py-4 transition-colors duration-300"
          style={{
            backgroundColor: stagePalette.bg,
            color: stagePalette.text,
          }}
        >
          {/* Lớp hiệu ứng rơi trực quan theo chủ đề mùa & chế độ Sáng/Tối đang xem thử */}
          {showSeasonalEffect && settings.theme.seasonTheme === "SPRING" &&
            (settings.theme.tetEvent.enabled ? (
              <TetBlossoms depth="all" density={effectDensity} className="z-10" />
            ) : (
              <FallingPetals depth="all" density={effectDensity} className="z-10" />
            ))}
          {showSeasonalEffect && settings.theme.seasonTheme === "SUMMER" && (
            <>
              <SummerSunlight
                depth="all"
                tone={isDarkStage ? "firefly" : "sunlight"}
                density={effectDensity}
                className="z-10"
              />
              <DriftingSeeds
                depth="all"
                tone={isDarkStage ? "light" : "warm"}
                density={effectDensity * 1.1}
                className="z-10"
              />
            </>
          )}
          {showSeasonalEffect && settings.theme.seasonTheme === "AUTUMN" && (
            <FallingLeaves depth="all" density={effectDensity} className="z-10" />
          )}
          {showSeasonalEffect && settings.theme.seasonTheme === "WINTER" &&
            (settings.theme.christmasEvent.enabled ? (
              <ChristmasSnow
                depth="all"
                tone={isDarkStage ? "light" : "champagne"}
                density={effectDensity}
                className="z-10"
              />
            ) : (
              <FallingSnow
                depth="all"
                tone={isDarkStage ? "light" : "icy"}
                density={effectDensity}
                className="z-10"
              />
            ))}

          <div className="relative z-20 space-y-4">
            {/* Đầu thẻ: Tên thương hiệu + Trạng thái hoạt động + Icon chủ đề (chỉ icon) */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Image
                  src={logoUrl}
                  alt=""
                  width={32}
                  height={32}
                  unoptimized
                  className="size-8 shrink-0 object-contain"
                />
                <span
                  className="truncate font-[family-name:var(--font-playfair)] text-lg font-semibold transition-colors duration-300"
                  style={{ color: settings.brand.nameVi.trim() ? stagePalette.accent : stagePalette.muted }}
                >
                  {settings.brand.nameVi.trim() || t("preview.brandEmpty")}
                </span>
                <span
                  className={
                    settings.seo.maintenanceMode
                      ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700"
                      : "inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-700"
                  }
                  style={
                    isDarkStage
                      ? { color: settings.seo.maintenanceMode ? "#FCD34D" : "#6EE7B7" }
                      : undefined
                  }
                >
                  <span
                    aria-hidden
                    className={
                      settings.seo.maintenanceMode
                        ? "size-1.5 rounded-full bg-amber-500"
                        : "size-1.5 rounded-full bg-emerald-500"
                    }
                  />
                  {t(settings.seo.maintenanceMode ? "preview.stateMaintenance" : "preview.stateOnline")}
                </span>
              </div>
              <AdminTooltip content={t(`theme.seasons.${settings.theme.seasonTheme}.name`)}>
                <span
                  aria-label={t(`theme.seasons.${settings.theme.seasonTheme}.name`)}
                  className="grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-300"
                  style={{ backgroundColor: stagePalette.badgeBg, color: stagePalette.accent }}
                >
                  <SeasonIcon size={14} aria-hidden />
                </span>
              </AdminTooltip>
            </div>

            {/* Mini-hero: Khẩu hiệu + Nhãn dán sự kiện (tối đa 2 dòng) + Khoảng thời gian áp dụng */}
            <div className="space-y-2.5 pt-1">
              {settings.brand.taglineVi.trim() && (
                <p
                  className="line-clamp-2 font-[family-name:var(--font-playfair)] text-xs leading-relaxed transition-colors duration-300"
                  style={{ color: stagePalette.muted }}
                >
                  {settings.brand.taglineVi.trim()}
                </p>
              )}

              {eventBadgeText && (
                <p
                  className="line-clamp-2 break-words text-xs font-medium leading-snug transition-colors duration-300"
                  style={{ color: stagePalette.accent }}
                >
                  {eventBadgeText}
                </p>
              )}

              {scheduleRangeLabel && (
                <p
                  className="inline-flex items-center gap-1.5 text-2xs font-medium tabular-nums transition-colors duration-300"
                  style={{ color: stagePalette.muted }}
                >
                  <CalendarRange size={11} aria-hidden />
                  {scheduleRangeLabel}
                </p>
              )}
            </div>

            {/* Chân vùng xem trước: Công tắc bật/tắt sự kiện (khi đúng mùa Xuân/Đông) bên trái + Nút đổi Sáng/Tối bên phải */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <div>
                {activeSeasonEvent && (
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <AdminCheckbox
                      checked={activeSeasonEvent.config.enabled}
                      onChange={(enabled) =>
                        activeSeasonEvent.kind === "tet"
                          ? onThemeChange({ tetEvent: { ...settings.theme.tetEvent, enabled } })
                          : onThemeChange({ christmasEvent: { ...settings.theme.christmasEvent, enabled } })
                      }
                      label={t(`events.${activeSeasonEvent.kind}.enable`)}
                    />
                    <span
                      className="text-xs font-medium transition-colors duration-300"
                      style={{ color: activeSeasonEvent.config.enabled ? stagePalette.text : stagePalette.muted }}
                    >
                      {t(`events.${activeSeasonEvent.kind}.title`)}
                    </span>
                  </label>
                )}
              </div>

              {settings.theme.allowDarkMode && (
                <AdminTooltip content={t(isDarkStage ? "preview.lightMode" : "preview.darkMode")}>
                  <button
                    type="button"
                    onClick={() => setDarkPreview((prev) => !prev)}
                    aria-label={t(isDarkStage ? "preview.lightMode" : "preview.darkMode")}
                    aria-pressed={isDarkStage}
                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-black/15"
                    style={{
                      borderColor: stagePalette.border,
                      backgroundColor: stagePalette.surface,
                      color: stagePalette.accent,
                    }}
                  >
                    {isDarkStage ? <Sun size={14} aria-hidden /> : <Moon size={14} aria-hidden />}
                  </button>
                </AdminTooltip>
              )}
            </div>
          </div>
        </div>

        {/* Phần tùy chọn mở dialog (3 mục kiểu AdminAdvancedAction) */}
        <div
          className="border-t border-dashed p-5 transition-colors duration-300"
          style={{ backgroundColor: palette.surface, borderColor: palette.border }}
        >
          <h3 className="mb-2 text-xs font-semibold" style={{ color: palette.accent }}>
            {t("preview.controlsTitle")}
          </h3>

          <div className="divide-y divide-dashed" style={{ borderColor: palette.border }}>
            <div className="py-1 first:pt-0" style={{ borderColor: palette.border }}>
              <PreviewOptionRow
                icon={MapPin}
                label={t("brand.contactTitle")}
                description={contactSummary}
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("contact")}
              />
            </div>
            <div className="py-1" style={{ borderColor: palette.border }}>
              <PreviewOptionRow
                icon={BookOpen}
                label={t("about.title")}
                description={aboutSummary}
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("about")}
              />
            </div>
            <div className="py-1" style={{ borderColor: palette.border }}>
              <PreviewOptionRow
                icon={Search}
                label={t("seo.title")}
                description={seoSummary}
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("seo")}
              />
            </div>
            {settings.theme.announcementEnabled && (
              <div className="py-1" style={{ borderColor: palette.border }}>
                <PreviewOptionRow
                  icon={Megaphone}
                  label={t("theme.announcementTitle")}
                  description={announcementSummary}
                  borderColor={palette.border}
                  mutedColor={palette.muted}
                  onClick={() => setActiveDialog("announcement")}
                />
              </div>
            )}
            {activeSeasonEvent?.config.enabled && (
              <div className="py-1" style={{ borderColor: palette.border }}>
                <PreviewOptionRow
                  icon={activeSeasonEvent.icon}
                  label={t(`events.${activeSeasonEvent.kind}.title`)}
                  description={formatEventSummary(activeSeasonEvent.config)}
                  borderColor={palette.border}
                  mutedColor={palette.muted}
                  onClick={() => setActiveDialog(activeSeasonEvent.dialog)}
                />
              </div>
            )}
            <div className="py-1 last:pb-0" style={{ borderColor: palette.border }}>
              <PreviewOptionRow
                icon={SlidersHorizontal}
                label={t("options.advancedTitle")}
                description={t("options.advancedSummary", { count: activeAdvancedCount, total: advancedTotal })}
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("advanced")}
              />
            </div>
          </div>
        </div>
      </section>

      <ContactShowroomDialog
        open={activeDialog === "contact"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={savedSettings.brand}
        social={savedSettings.social}
        provinces={provinces}
        saving={savingDialog}
        onSave={(patch) =>
          onSaveDialog((base) => ({
            ...base,
            brand: { ...base.brand, ...patch.brand },
            social: { ...base.social, ...patch.social },
          }))
        }
      />
      <AboutPageDialog
        open={activeDialog === "about"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={savedSettings.about}
        saving={savingDialog}
        onSave={(patch) =>
          onSaveDialog((base) => ({
            ...base,
            about: { ...base.about, ...patch },
          }))
        }
      />
      <AdvancedOptionsDialog
        open={activeDialog === "advanced"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        theme={savedSettings.theme}
        social={savedSettings.social}
        seo={savedSettings.seo}
        saving={savingDialog}
        onSave={(patch) =>
          onSaveDialog((base) => ({
            ...base,
            theme: { ...base.theme, ...patch.theme },
            social: { ...base.social, ...patch.social },
            seo: { ...base.seo, ...patch.seo },
          }))
        }
      />
      <AnnouncementBarDialog
        open={activeDialog === "announcement"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={savedSettings.theme}
        saving={savingDialog}
        onSave={(patch) =>
          onSaveDialog((base) => ({
            ...base,
            theme: { ...base.theme, ...patch },
          }))
        }
      />
      <SeoDefaultDialog
        open={activeDialog === "seo"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={savedSettings.seo}
        saving={savingDialog}
        onSave={(patch) =>
          onSaveDialog((base) => ({
            ...base,
            seo: { ...base.seo, ...patch },
          }))
        }
      />
      <SeasonalEventDialog
        open={activeDialog === "tetEvent"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        kind="tet"
        value={savedSettings.theme.tetEvent}
        seasonStart={savedSettings.theme.scheduleStart}
        seasonEnd={savedSettings.theme.scheduleEnd}
        saving={savingDialog}
        onSave={(patch) =>
          onSaveDialog((base) => ({
            ...base,
            theme: { ...base.theme, tetEvent: { ...base.theme.tetEvent, ...patch } },
          }))
        }
      />
      <SeasonalEventDialog
        open={activeDialog === "christmasEvent"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        kind="christmas"
        value={savedSettings.theme.christmasEvent}
        seasonStart={savedSettings.theme.scheduleStart}
        seasonEnd={savedSettings.theme.scheduleEnd}
        saving={savingDialog}
        onSave={(patch) =>
          onSaveDialog((base) => ({
            ...base,
            theme: { ...base.theme, christmasEvent: { ...base.theme.christmasEvent, ...patch } },
          }))
        }
      />
    </>
  );
}

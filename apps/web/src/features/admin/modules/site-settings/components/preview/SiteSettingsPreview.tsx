"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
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
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AdminStatusText } from "@/features/admin/core/ui";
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
import { AdvancedOptionsDialog } from "../dialog/AdvancedOptionsDialog";
import { AnnouncementBarDialog } from "../dialog/AnnouncementBarDialog";
import { ContactShowroomDialog } from "../dialog/ContactShowroomDialog";
import { SeasonalEventDialog } from "../dialog/SeasonalEventDialog";
import { SeoDefaultDialog } from "../dialog/SeoDefaultDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

const INTENSITY_DENSITY: Record<EffectIntensity, number> = {
  LOW: 0.5,
  MEDIUM: 0.9,
  HIGH: 1.4,
};

type ActiveDialog = "contact" | "advanced" | "announcement" | "seo" | "tetEvent" | "christmasEvent" | null;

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
    bg: "#FDF4F5",
    surface: "rgba(255, 255, 255, 0.78)",
    bar: "#9D2847",
    accent: "#B83254",
    text: "#351923",
    muted: "#7A5260",
    border: "#F0D5DC",
    badgeBg: "rgba(184, 50, 84, 0.1)",
  },
  SUMMER: {
    icon: Sun,
    bg: "#FBF9F3",
    surface: "rgba(255, 255, 255, 0.8)",
    bar: "#8C6226",
    accent: "#9A6B27",
    text: "#2E2417",
    muted: "#6E614E",
    border: "#E7DEC9",
    badgeBg: "rgba(154, 107, 39, 0.1)",
  },
  AUTUMN: {
    icon: Leaf,
    bg: "#FAF5EE",
    surface: "rgba(255, 255, 255, 0.76)",
    bar: "#7C2D12",
    accent: "#9A3412",
    text: "#3B2214",
    muted: "#7A5844",
    border: "#E9D9C8",
    badgeBg: "rgba(154, 52, 18, 0.1)",
  },
  WINTER: {
    icon: Snowflake,
    bg: "#F5F6FA",
    surface: "rgba(255, 255, 255, 0.82)",
    bar: "#2B3A67",
    accent: "#374B82",
    text: "#1C2236",
    muted: "#5B6582",
    border: "#D8DFEE",
    badgeBg: "rgba(55, 75, 130, 0.11)",
  },
};

/** Bảng màu riêng khi bật sự kiện lễ hội (Tết đỏ son ấm, Giáng Sinh xanh thông + đỏ nhung ấm) */
const EVENT_PREVIEW_PALETTE: Record<"tet" | "christmas", PreviewPalette> = {
  tet: {
    icon: Sparkles,
    bg: "#FDF6EE",
    surface: "rgba(255, 255, 255, 0.8)",
    bar: "#9E1B1B",
    accent: "#B91C1C",
    text: "#2E1412",
    muted: "#7A4E48",
    border: "#EED5C8",
    badgeBg: "rgba(185, 28, 28, 0.11)",
  },
  christmas: {
    icon: Gift,
    bg: "#FAF7F2",
    surface: "rgba(255, 255, 255, 0.82)",
    bar: "#1B4D3E",
    accent: "#C41E3A",
    text: "#1E2B24",
    muted: "#5C6960",
    border: "#DDD9CE",
    badgeBg: "rgba(196, 30, 58, 0.1)",
  },
};

/** Bảng màu Dark Mode khớp token thực tế của storefront trong globals.css (chỉ dùng cho khung xem trước) */
const PREVIEW_DARK_PALETTE: Record<SeasonTheme, PreviewPalette> = {
  DEFAULT: {
    icon: Palette,
    bg: "#141112",
    surface: "rgba(31, 26, 28, 0.86)",
    bar: "#94293E",
    accent: "#EBC5C8",
    text: "#F2ECE9",
    muted: "#A89A9E",
    border: "#382E31",
    badgeBg: "rgba(148, 41, 62, 0.28)",
  },
  SPRING: {
    icon: Flower2,
    bg: "#161013",
    surface: "rgba(33, 24, 28, 0.86)",
    bar: "#C44264",
    accent: "#F6CBD5",
    text: "#F6ECEF",
    muted: "#B298A1",
    border: "#3C2B32",
    badgeBg: "rgba(196, 66, 100, 0.26)",
  },
  SUMMER: {
    icon: Sun,
    bg: "#15130E",
    surface: "rgba(32, 28, 21, 0.86)",
    bar: "#9A6B27",
    accent: "#F3DFB4",
    text: "#F4EFE6",
    muted: "#ABA08E",
    border: "#3A3327",
    badgeBg: "rgba(154, 107, 39, 0.28)",
  },
  AUTUMN: {
    icon: Leaf,
    bg: "#16120F",
    surface: "rgba(34, 27, 23, 0.86)",
    bar: "#B44822",
    accent: "#F4CEB2",
    text: "#F5EFE9",
    muted: "#B09B8D",
    border: "#3D3129",
    badgeBg: "rgba(180, 72, 34, 0.28)",
  },
  WINTER: {
    icon: Snowflake,
    bg: "#10121B",
    surface: "rgba(25, 29, 43, 0.86)",
    bar: "#3B528C",
    accent: "#D7E2F7",
    text: "#EEF1F8",
    muted: "#9AA4BC",
    border: "#2D364D",
    badgeBg: "rgba(59, 82, 140, 0.3)",
  },
};

const EVENT_PREVIEW_DARK_PALETTE: Record<"tet" | "christmas", PreviewPalette> = {
  tet: {
    icon: Sparkles,
    bg: "#1A100E",
    surface: "rgba(38, 22, 19, 0.86)",
    bar: "#B91C1C",
    accent: "#F8C8A4",
    text: "#FAF0E8",
    muted: "#B8988C",
    border: "#442822",
    badgeBg: "rgba(185, 28, 28, 0.3)",
  },
  christmas: {
    icon: Gift,
    bg: "#101714",
    surface: "rgba(22, 34, 28, 0.86)",
    bar: "#1F5E4B",
    accent: "#F4B4BF",
    text: "#EEF4F0",
    muted: "#96A89E",
    border: "#2A3E35",
    badgeBg: "rgba(196, 30, 58, 0.26)",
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
  updatedAt,
  updatedBy,
  savingDialog,
  onSaveDialog,
}: {
  settings: SiteSettingsValue;
  savedSettings: SiteSettingsValue;
  provinces: SiteProvinceOption[];
  updatedAt: string | null;
  updatedBy: string | null;
  savingDialog: boolean;
  onSaveDialog: (updater: (base: SiteSettingsValue) => SiteSettingsValue) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const format = useFormatter();
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [darkPreview, setDarkPreview] = useState(false);
  const isDarkStage = settings.theme.allowDarkMode && darkPreview;
  const activeSeasonEvent =
    settings.theme.seasonTheme === "SPRING"
      ? { kind: "tet" as const, config: settings.theme.tetEvent, dialog: "tetEvent" as const, icon: Sparkles }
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

  const formattedUpdatedAt = updatedAt
    ? format.dateTime(new Date(updatedAt), {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: SHOP_TIME_ZONE,
      })
    : null;

  const activeAdvancedCount = [
    settings.theme.clickSparkEnabled,
    settings.theme.seasonalEffectEnabled,
    settings.theme.allowDarkMode,
    settings.social.floatingChatEnabled,
    settings.seo.maintenanceMode,
  ].filter(Boolean).length;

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
  const EventRibbonIcon = activeSeasonEvent?.icon ?? Sparkles;

  const scheduleRangeLabel =
    settings.theme.scheduleStart || settings.theme.scheduleEnd
      ? `${formatIsoVi(settings.theme.scheduleStart) || "…"} → ${formatIsoVi(settings.theme.scheduleEnd) || "…"}`
      : null;

  const stageSwatches = [stagePalette.bg, stagePalette.bar, stagePalette.accent, stagePalette.text];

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
                  <span className="relative z-10 flex min-w-0 flex-1 items-center justify-center gap-1.5">
                    <EventRibbonIcon size={11} className="shrink-0 text-[#FDE68A]" />
                    <span className="truncate">
                      {activeSeasonEvent.config.bannerVi.trim() ||
                        activeSeasonEvent.config.badgeVi.trim() ||
                        t(`events.${activeSeasonEvent.kind}.title`)}
                    </span>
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
            {/* Đầu thẻ: Tên thương hiệu + Tag chủ đề / sự kiện */}
            <div className="flex items-center justify-between gap-2">
              <span
                className="font-[family-name:var(--font-playfair)] text-lg font-semibold transition-colors duration-300"
                style={{ color: settings.brand.nameVi.trim() ? stagePalette.accent : stagePalette.muted }}
              >
                {settings.brand.nameVi.trim() || t("preview.brandEmpty")}
              </span>
              <span
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-2xs font-medium transition-colors duration-300"
                style={{ backgroundColor: stagePalette.badgeBg, color: stagePalette.accent }}
              >
                <SeasonIcon size={12} aria-hidden />
                {activeSeasonEvent?.config.enabled && activeSeasonEvent.config.badgeVi.trim()
                  ? activeSeasonEvent.config.badgeVi
                  : t(`theme.seasons.${settings.theme.seasonTheme}.name`)}
              </span>
            </div>

            {/* Mini-hero mô phỏng khẩu hiệu & nút bấm theo màu chủ đạo của mùa */}
            <div className="space-y-2.5 pt-1">
              {settings.brand.taglineVi.trim() && (
                <p
                  className="line-clamp-2 font-[family-name:var(--font-playfair)] text-xs leading-relaxed transition-colors duration-300"
                  style={{ color: stagePalette.muted }}
                >
                  {settings.brand.taglineVi.trim()}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span
                  aria-hidden
                  className="inline-flex items-center rounded-full px-3 py-1 text-2xs font-medium text-white shadow-2xs transition-colors duration-300"
                  style={{ backgroundColor: stagePalette.bar }}
                >
                  {t("preview.sampleCta")}
                </span>
                {scheduleRangeLabel && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-2xs font-medium tabular-nums transition-colors duration-300"
                    style={{
                      borderColor: stagePalette.border,
                      backgroundColor: stagePalette.surface,
                      color: stagePalette.muted,
                    }}
                  >
                    <CalendarRange size={11} aria-hidden />
                    {scheduleRangeLabel}
                  </span>
                )}
              </div>
            </div>

            {/* Chân vùng xem trước: Dải 4 chấm màu chủ đề + Công tắc xem thử Sáng / Tối */}
            <div className="flex items-center justify-between gap-2 pt-2">
              <div
                aria-hidden
                className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1 transition-colors duration-300"
                style={{
                  borderColor: stagePalette.border,
                  backgroundColor: stagePalette.surface,
                }}
              >
                {stageSwatches.map((hex, index) => (
                  <span
                    key={`${hex}-${index}`}
                    className="size-3 rounded-full ring-1 ring-black/15"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              {settings.theme.allowDarkMode && (
                <div
                  className="inline-flex items-center rounded-full border p-0.5 transition-colors duration-300"
                  style={{
                    borderColor: stagePalette.border,
                    backgroundColor: stagePalette.surface,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setDarkPreview(false)}
                    aria-label={t("preview.lightMode")}
                    aria-pressed={!isDarkStage}
                    className="grid size-6 cursor-pointer place-items-center rounded-full transition-colors"
                    style={
                      !isDarkStage
                        ? { backgroundColor: stagePalette.bar, color: "#FFFFFF" }
                        : { color: stagePalette.muted }
                    }
                  >
                    <Sun size={12} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDarkPreview(true)}
                    aria-label={t("preview.darkMode")}
                    aria-pressed={isDarkStage}
                    className="grid size-6 cursor-pointer place-items-center rounded-full transition-colors"
                    style={
                      isDarkStage
                        ? { backgroundColor: stagePalette.bar, color: "#FFFFFF" }
                        : { color: stagePalette.muted }
                    }
                  >
                    <Moon size={12} aria-hidden />
                  </button>
                </div>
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
                description={t("options.advancedSummary", { count: activeAdvancedCount, total: 5 })}
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("advanced")}
              />
            </div>
          </div>
        </div>

        {/* Thông tin chung */}
        <div
          className="border-t border-dashed p-5"
          style={{ backgroundColor: palette.surface, borderColor: palette.border }}
        >
          <h3 className="mb-2 text-xs font-semibold" style={{ color: palette.accent }}>
            {t("preview.statusTitle")}
          </h3>
          <dl className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt style={{ color: palette.muted }}>{t("preview.storeState")}</dt>
              <dd>
                <AdminStatusText tone={settings.seo.maintenanceMode ? "warning" : "success"}>
                  {t(settings.seo.maintenanceMode ? "preview.stateMaintenance" : "preview.stateOnline")}
                </AdminStatusText>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt style={{ color: palette.muted }}>{t("preview.updatedBy")}</dt>
              <dd className="truncate font-medium">{updatedBy ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt style={{ color: palette.muted }}>{t("preview.updatedAt")}</dt>
              <dd className="tabular-nums">{formattedUpdatedAt ?? "—"}</dd>
            </div>
          </dl>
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

"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  Flower2,
  Gift,
  Leaf,
  Mail,
  MapPin,
  Megaphone,
  Palette,
  Phone,
  Search,
  Share2,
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
  type SiteBrandSettings,
  type SiteProvinceOption,
  type SiteSeoOpsSettings,
  type SiteSettingsValue,
  type SiteSocialSettings,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";
import { formatLocationAddress } from "../../data/siteSettings.defaults";
import {
  AdvancedOptionsDialog,
  AnnouncementBarDialog,
  ContactShowroomDialog,
  SeasonalEventDialog,
  SeoDefaultDialog,
  SocialChannelsDialog,
} from "../dialog/SiteSettingsDialogs";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

const INTENSITY_DENSITY: Record<EffectIntensity, number> = {
  LOW: 0.5,
  MEDIUM: 0.9,
  HIGH: 1.4,
};

type ActiveDialog = "contact" | "advanced" | "social" | "announcement" | "seo" | "tetEvent" | "christmasEvent" | null;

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
  provinces,
  version,
  updatedAt,
  updatedBy,
  onBrandChange,
  onThemeChange,
  onSocialChange,
  onSeoChange,
}: {
  settings: SiteSettingsValue;
  provinces: SiteProvinceOption[];
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  onBrandChange: (patch: Partial<SiteBrandSettings>) => void;
  onThemeChange: (patch: Partial<SiteThemeSettings>) => void;
  onSocialChange: (patch: Partial<SiteSocialSettings>) => void;
  onSeoChange: (patch: Partial<SiteSeoOpsSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const format = useFormatter();
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const activeSeasonEvent =
    settings.theme.seasonTheme === "SPRING"
      ? { kind: "tet" as const, config: settings.theme.tetEvent, dialog: "tetEvent" as const, icon: Sparkles }
      : settings.theme.seasonTheme === "WINTER"
        ? { kind: "christmas" as const, config: settings.theme.christmasEvent, dialog: "christmasEvent" as const, icon: Gift }
        : null;

  const palette = activeSeasonEvent?.config.enabled
    ? EVENT_PREVIEW_PALETTE[activeSeasonEvent.kind]
    : PREVIEW_PALETTE[settings.theme.seasonTheme];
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
  const contactSummary =
    activeLocations.length > 1
      ? t("options.locationsSummary", { count: activeLocations.length, primary: primaryLocation?.provinceName || primaryAddress || "—" })
      : [settings.brand.hotline, primaryAddress].filter((item) => item.trim().length > 0).join(" · ") ||
        settings.brand.supportEmail.trim() ||
        t("options.contactEmpty");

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

  const topBannerText =
    activeSeasonEvent?.config.enabled && activeSeasonEvent.config.bannerVi.trim()
      ? activeSeasonEvent.config.bannerVi
      : settings.theme.announcementEnabled && settings.theme.announcementVi.trim()
        ? settings.theme.announcementVi
        : null;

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
        {/* Lớp hiệu ứng rơi trực quan theo chủ đề mùa & sự kiện đang chọn (không cản thao tác bấm bên dưới) */}
        {showSeasonalEffect && settings.theme.seasonTheme === "SPRING" &&
          (settings.theme.tetEvent.enabled ? (
            <TetBlossoms depth="all" density={effectDensity} className="z-10" />
          ) : (
            <FallingPetals depth="all" density={effectDensity} className="z-10" />
          ))}
        {showSeasonalEffect && settings.theme.seasonTheme === "SUMMER" && (
          <>
            <SummerSunlight depth="all" tone="sunlight" density={effectDensity} className="z-10" />
            <DriftingSeeds depth="all" tone="warm" density={effectDensity * 1.1} className="z-10" />
          </>
        )}
        {showSeasonalEffect && settings.theme.seasonTheme === "AUTUMN" && (
          <FallingLeaves depth="all" density={effectDensity} className="z-10" />
        )}
        {showSeasonalEffect && settings.theme.seasonTheme === "WINTER" &&
          (settings.theme.christmasEvent.enabled ? (
            <ChristmasSnow depth="all" tone="champagne" density={effectDensity} className="z-10" />
          ) : (
            <FallingSnow depth="all" tone="icy" density={effectDensity} className="z-10" />
          ))}
        {/* Dải thông báo / sự kiện lễ hội xem trước trực tiếp */}
        {topBannerText && (
          <div
            className="px-4 py-2 text-center text-2xs font-medium text-white transition-colors duration-300"
            style={{ backgroundColor: palette.bar }}
          >
            {topBannerText}
          </div>
        )}

        {/* Khối xem trước nhận diện + liên hệ theo theme */}
        <div className="space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-[family-name:var(--font-playfair)] text-lg font-semibold transition-colors duration-300"
              style={{ color: palette.accent }}
            >
              {settings.brand.nameVi || "Thiên Canh"}
            </span>
            <span
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-2xs font-medium transition-colors duration-300"
              style={{ backgroundColor: palette.badgeBg, color: palette.accent }}
            >
              <SeasonIcon size={12} aria-hidden />
              {activeSeasonEvent?.config.enabled && activeSeasonEvent.config.badgeVi.trim()
                ? activeSeasonEvent.config.badgeVi
                : t(`theme.seasons.${settings.theme.seasonTheme}.name`)}
            </span>
          </div>

          {settings.seo.maintenanceMode ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle size={13} aria-hidden /> {t("preview.maintenanceBadge")}
              </p>
              <p className="mt-1 leading-relaxed">{settings.seo.maintenanceMessageVi}</p>
            </div>
          ) : (
            <div>
              {settings.brand.taglineVi && (
                <p className="font-[family-name:var(--font-playfair)] text-sm font-medium">
                  {settings.brand.taglineVi}
                </p>
              )}
              {settings.brand.footerSummaryVi && (
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: palette.muted }}>
                  {settings.brand.footerSummaryVi}
                </p>
              )}
            </div>
          )}

          {(settings.brand.hotline || settings.brand.supportEmail || settings.brand.addressVi) && (
            <div
              className="space-y-1 border-t border-dashed pt-2.5 text-xs"
              style={{ borderColor: palette.border, color: palette.muted }}
            >
              {settings.brand.hotline && (
                <p className="flex items-center gap-1.5">
                  <Phone size={12} aria-hidden /> {settings.brand.hotline}
                </p>
              )}
              {settings.brand.supportEmail && (
                <p className="flex items-center gap-1.5">
                  <Mail size={12} aria-hidden /> {settings.brand.supportEmail}
                </p>
              )}
              {primaryAddress && (
                <p className="flex items-start gap-1.5">
                  <MapPin size={12} className="mt-0.5 shrink-0" aria-hidden />
                  <span>
                    {primaryAddress}
                    {activeLocations.length > 1 && (
                      <span className="ml-1 opacity-75">
                        ({t("options.moreLocations", { count: activeLocations.length - 1 })})
                      </span>
                    )}
                  </span>
                </p>
              )}
            </div>
          )}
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
            {activeSeasonEvent && (
              <div className="py-1 first:pt-0" style={{ borderColor: palette.border }}>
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
                icon={SlidersHorizontal}
                label={t("options.advancedTitle")}
                description={t("options.advancedSummary", { count: activeAdvancedCount, total: 5 })}
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("advanced")}
              />
            </div>
            <div className="py-1" style={{ borderColor: palette.border }}>
              <PreviewOptionRow
                icon={Share2}
                label={t("social.title")}
                description={
                  linkedSocialCount > 0
                    ? t("options.socialSummary", { count: linkedSocialCount, total: socialUrls.length })
                    : t("options.socialEmpty")
                }
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("social")}
              />
            </div>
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
            <div className="py-1 last:pb-0" style={{ borderColor: palette.border }}>
              <PreviewOptionRow
                icon={Search}
                label={t("seo.title")}
                description={seoSummary}
                borderColor={palette.border}
                mutedColor={palette.muted}
                onClick={() => setActiveDialog("seo")}
              />
            </div>
          </div>
        </div>

        {/* Thông tin chung & phiên bản */}
        <div
          className="border-t border-dashed p-5"
          style={{ backgroundColor: palette.surface, borderColor: palette.border }}
        >
          <h3 className="mb-2 text-xs font-semibold" style={{ color: palette.accent }}>
            {t("preview.statusTitle")}
          </h3>
          <dl className="divide-y divide-dashed text-xs" style={{ borderColor: palette.border }}>
            <div className="flex items-center justify-between gap-2 py-1.5">
              <dt style={{ color: palette.muted }}>{t("preview.storeState")}</dt>
              <dd>
                <AdminStatusText tone={settings.seo.maintenanceMode ? "warning" : "success"}>
                  {t(settings.seo.maintenanceMode ? "preview.stateMaintenance" : "preview.stateOnline")}
                </AdminStatusText>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-1.5" style={{ borderColor: palette.border }}>
              <dt style={{ color: palette.muted }}>{t("preview.version")}</dt>
              <dd className="font-mono font-medium tabular-nums">v{version}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-1.5" style={{ borderColor: palette.border }}>
              <dt style={{ color: palette.muted }}>{t("preview.updatedBy")}</dt>
              <dd className="truncate font-medium">{updatedBy ?? "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-1.5" style={{ borderColor: palette.border }}>
              <dt style={{ color: palette.muted }}>{t("preview.updatedAt")}</dt>
              <dd className="tabular-nums">{formattedUpdatedAt ?? "—"}</dd>
            </div>
          </dl>
        </div>
      </section>

      <ContactShowroomDialog
        open={activeDialog === "contact"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={settings.brand}
        provinces={provinces}
        onChange={onBrandChange}
      />
      <AdvancedOptionsDialog
        open={activeDialog === "advanced"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        theme={settings.theme}
        social={settings.social}
        seo={settings.seo}
        onThemeChange={onThemeChange}
        onSocialChange={onSocialChange}
        onSeoChange={onSeoChange}
      />
      <SocialChannelsDialog
        open={activeDialog === "social"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={settings.social}
        onChange={onSocialChange}
      />
      <AnnouncementBarDialog
        open={activeDialog === "announcement"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={settings.theme}
        onChange={onThemeChange}
      />
      <SeoDefaultDialog
        open={activeDialog === "seo"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        value={settings.seo}
        onChange={onSeoChange}
      />
      <SeasonalEventDialog
        open={activeDialog === "tetEvent"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        kind="tet"
        value={settings.theme.tetEvent}
        seasonStart={settings.theme.scheduleStart}
        seasonEnd={settings.theme.scheduleEnd}
        onChange={(patch) => onThemeChange({ tetEvent: { ...settings.theme.tetEvent, ...patch } })}
      />
      <SeasonalEventDialog
        open={activeDialog === "christmasEvent"}
        onOpenChange={(open) => !open && setActiveDialog(null)}
        kind="christmas"
        value={settings.theme.christmasEvent}
        seasonStart={settings.theme.scheduleStart}
        seasonEnd={settings.theme.scheduleEnd}
        onChange={(patch) => onThemeChange({ christmasEvent: { ...settings.theme.christmasEvent, ...patch } })}
      />
    </>
  );
}

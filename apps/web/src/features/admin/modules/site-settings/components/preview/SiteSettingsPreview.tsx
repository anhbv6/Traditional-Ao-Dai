"use client";

import { AlertTriangle, Mail, MapPin, Phone } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminStatusText } from "@/features/admin/core/ui";
import { type SeasonTheme, type SiteSettingsValue } from "../../types/siteSettings.types";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

const PREVIEW_PALETTE: Record<SeasonTheme, { bg: string; bar: string; accent: string; text: string }> = {
  DEFAULT: { bg: "#F7F2EC", bar: "#6E1A2A", accent: "#6E1A2A", text: "#2D2420" },
  SPRING_TET: { bg: "#FDF4F2", bar: "#991B1B", accent: "#B91C1C", text: "#3B1515" },
  SUMMER: { bg: "#F4F9F8", bar: "#115E59", accent: "#0F766E", text: "#163330" },
  AUTUMN: { bg: "#FAF5EE", bar: "#7C2D12", accent: "#9A3412", text: "#3B2214" },
  WINTER_XMAS: { bg: "#F3F5F8", bar: "#1E3A5F", accent: "#1E3A5F", text: "#1A2433" },
};

/** Cột phải xem trước trực tiếp chủ đề theo mùa, thanh thông báo, thông tin chân trang và phiên bản */
export function SiteSettingsPreview({
  settings,
  version,
  updatedAt,
  updatedBy,
}: {
  settings: SiteSettingsValue;
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const format = useFormatter();
  const palette = PREVIEW_PALETTE[settings.theme.seasonTheme];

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

  return (
    <div className="space-y-5">
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-3 flex items-center justify-between gap-2 border-b border-[#F4F4F5] pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#09090B]">{t("preview.title")}</h2>
            <p className="mt-0.5 text-xs text-[#71717A]">{t("preview.description")}</p>
          </div>
        </header>

        {/* Mô phỏng khung cửa hàng nhỏ */}
        <div
          className="overflow-hidden rounded-xl border border-[#E4E4E7]"
          style={{ backgroundColor: palette.bg, color: palette.text }}
        >
          {settings.theme.announcementEnabled && settings.theme.announcementVi.trim() && (
            <div
              className="px-3 py-1.5 text-center text-2xs font-medium text-white"
              style={{ backgroundColor: palette.bar }}
            >
              {settings.theme.announcementVi}
            </div>
          )}

          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2.5">
              <span className="font-[family-name:var(--font-playfair)] text-base font-semibold" style={{ color: palette.accent }}>
                {settings.brand.nameVi || "Thiên Canh"}
              </span>
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-2xs font-medium text-[#3F3F46]">
                {t(`theme.seasons.${settings.theme.seasonTheme}.name`)}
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
                <p className="font-[family-name:var(--font-playfair)] text-sm font-medium">
                  {settings.brand.taglineVi}
                </p>
                <p className="mt-1 text-2xs leading-relaxed opacity-80">{settings.brand.footerSummaryVi}</p>
              </div>
            )}

            <div className="space-y-1 border-t border-black/10 pt-2.5 text-2xs opacity-85">
              {settings.brand.hotline && (
                <p className="flex items-center gap-1.5">
                  <Phone size={11} aria-hidden /> {settings.brand.hotline}
                </p>
              )}
              {settings.brand.supportEmail && (
                <p className="flex items-center gap-1.5">
                  <Mail size={11} aria-hidden /> {settings.brand.supportEmail}
                </p>
              )}
              {settings.brand.addressVi && (
                <p className="flex items-start gap-1.5">
                  <MapPin size={11} className="mt-0.5 shrink-0" aria-hidden /> {settings.brand.addressVi}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Thông tin phiên bản & truy vết */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <h3 className="mb-2.5 text-body font-semibold text-[#09090B]">{t("preview.statusTitle")}</h3>
        <dl className="divide-y divide-[#F4F4F5] text-xs">
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-[#71717A]">{t("preview.storeState")}</dt>
            <dd>
              <AdminStatusText tone={settings.seo.maintenanceMode ? "warning" : "success"}>
                {t(settings.seo.maintenanceMode ? "preview.stateMaintenance" : "preview.stateOnline")}
              </AdminStatusText>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-[#71717A]">{t("preview.version")}</dt>
            <dd className="font-mono font-medium text-[#09090B] tabular-nums">v{version}</dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-[#71717A]">{t("preview.updatedBy")}</dt>
            <dd className="truncate font-medium text-[#09090B]">{updatedBy ?? "—"}</dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-[#71717A]">{t("preview.updatedAt")}</dt>
            <dd className="tabular-nums text-[#09090B]">{formattedUpdatedAt ?? "—"}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

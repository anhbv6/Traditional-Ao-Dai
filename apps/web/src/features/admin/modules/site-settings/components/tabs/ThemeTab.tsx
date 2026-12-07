"use client";

import { Flower2, Leaf, Palette, Snowflake, Sparkles, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  AdminDatePicker,
  AdminField,
  AdminFilterSelect,
  AdminLangSwitch,
  AdminSwitch,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  EFFECT_INTENSITIES,
  SEASON_THEMES,
  type EffectIntensity,
  type SeasonTheme,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";

const SEASON_META: Record<
  SeasonTheme,
  { icon: typeof Palette; swatches: [string, string, string] }
> = {
  DEFAULT: { icon: Palette, swatches: ["#F7F2EC", "#6E1A2A", "#C8A97E"] },
  SPRING_TET: { icon: Flower2, swatches: ["#FDF4F2", "#B91C1C", "#D97706"] },
  SUMMER: { icon: Sun, swatches: ["#F5F9F8", "#0F766E", "#D97706"] },
  AUTUMN: { icon: Leaf, swatches: ["#FAF5EE", "#9A3412", "#B45309"] },
  WINTER_XMAS: { icon: Snowflake, swatches: ["#F4F6F9", "#1E3A5F", "#991B1B"] },
};

/** Tab Giao diện & Theo mùa: chọn chủ đề theo mùa, hiệu ứng rơi, lịch tự động và thanh thông báo */
export function ThemeTab({
  value,
  lang,
  onLangChange,
  onChange,
}: {
  value: SiteThemeSettings;
  lang: AdminContentLang;
  onLangChange: (lang: AdminContentLang) => void;
  onChange: (patch: Partial<SiteThemeSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");

  const scheduleInvalid =
    Boolean(value.scheduleStart && value.scheduleEnd) && value.scheduleStart > value.scheduleEnd;

  return (
    <div className="space-y-5">
      {/* Chủ đề theo mùa */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-4 border-b border-[#F4F4F5] pb-3">
          <h2 className="text-lg font-semibold text-[#09090B]">{t("theme.seasonTitle")}</h2>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("theme.seasonDescription")}</p>
        </header>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SEASON_THEMES.map((season) => {
            const meta = SEASON_META[season];
            const Icon = meta.icon;
            const selected = value.seasonTheme === season;
            return (
              <button
                key={season}
                type="button"
                onClick={() => onChange({ seasonTheme: season })}
                className={cn(
                  "flex cursor-pointer flex-col items-start rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]/15",
                  selected
                    ? "border-[#18181B] bg-[#FAFAFA] ring-1 ring-[#18181B]"
                    : "border-[#E4E4E7] bg-white hover:bg-[#FAFAFA]"
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex size-8 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#18181B]">
                    <Icon size={16} aria-hidden />
                  </span>
                  <span className="flex items-center gap-1">
                    {meta.swatches.map((hex) => (
                      <span
                        key={hex}
                        aria-hidden
                        className="size-3.5 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                </div>
                <span className="mt-2.5 text-sm font-semibold text-[#09090B]">{t(`theme.seasons.${season}.name`)}</span>
                <span className="mt-0.5 text-xs text-[#71717A]">{t(`theme.seasons.${season}.hint`)}</span>
              </button>
            );
          })}
        </div>

        {/* Lịch áp dụng tự động */}
        <div className="mt-5 grid gap-4 border-t border-[#F4F4F5] pt-4 sm:grid-cols-2">
          <AdminField label={t("theme.scheduleStart")} hint={t("theme.scheduleHint")}>
            <AdminDatePicker
              value={value.scheduleStart}
              onChange={(next) => onChange({ scheduleStart: next })}
            />
          </AdminField>
          <AdminField
            label={t("theme.scheduleEnd")}
            error={scheduleInvalid ? t("theme.scheduleError") : undefined}
          >
            <AdminDatePicker
              value={value.scheduleEnd}
              onChange={(next) => onChange({ scheduleEnd: next })}
            />
          </AdminField>
        </div>
      </section>

      {/* Hiệu ứng trực quan */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-4 border-b border-[#F4F4F5] pb-3">
          <h2 className="text-lg font-semibold text-[#09090B]">{t("theme.effectsTitle")}</h2>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("theme.effectsDescription")}</p>
        </header>

        <div className="space-y-4">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-medium text-[#09090B]">
                <Sparkles size={14} className="text-[#52525B]" aria-hidden />
                {t("theme.seasonalEffect")}
              </span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.seasonalEffectHint")}</span>
            </span>
            <AdminSwitch
              checked={value.seasonalEffectEnabled}
              onChange={(checked) => onChange({ seasonalEffectEnabled: checked })}
              label={t("theme.seasonalEffect")}
            />
          </label>

          {value.seasonalEffectEnabled && (
            <AdminField label={t("theme.effectIntensity")} hint={t("theme.effectIntensityHint")}>
              <AdminFilterSelect<EffectIntensity>
                value={value.effectIntensity}
                onChange={(next) => onChange({ effectIntensity: next })}
                options={EFFECT_INTENSITIES.map((level) => ({
                  value: level,
                  label: t(`theme.intensities.${level}`),
                }))}
                className="w-full sm:w-56"
              />
            </AdminField>
          )}

          <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-[#F4F4F5] pt-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("theme.clickSpark")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.clickSparkHint")}</span>
            </span>
            <AdminSwitch
              checked={value.clickSparkEnabled}
              onChange={(checked) => onChange({ clickSparkEnabled: checked })}
              label={t("theme.clickSpark")}
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-[#F4F4F5] pt-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("theme.allowDarkMode")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.allowDarkModeHint")}</span>
            </span>
            <AdminSwitch
              checked={value.allowDarkMode}
              onChange={(checked) => onChange({ allowDarkMode: checked })}
              label={t("theme.allowDarkMode")}
            />
          </label>
        </div>
      </section>

      {/* Thanh thông báo đầu trang */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#F4F4F5] pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#09090B]">{t("theme.announcementTitle")}</h2>
            <p className="mt-0.5 text-xs text-[#71717A]">{t("theme.announcementDescription")}</p>
          </div>
          <AdminLangSwitch
            value={lang}
            onChange={onLangChange}
            label={t("langLabel")}
            status={!value.announcementEn.trim() ? { en: "missing" } : undefined}
            missingLabel={t("missingEn")}
          />
        </header>

        <div className="space-y-4">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("theme.announcementEnable")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.announcementEnableHint")}</span>
            </span>
            <AdminSwitch
              checked={value.announcementEnabled}
              onChange={(checked) => onChange({ announcementEnabled: checked })}
              label={t("theme.announcementEnable")}
            />
          </label>

          <AdminTextField
            label={t(lang === "vi" ? "theme.announcementTextVi" : "theme.announcementTextEn")}
            value={lang === "vi" ? value.announcementVi : value.announcementEn}
            onValueChange={(next) =>
              onChange(lang === "vi" ? { announcementVi: next } : { announcementEn: next })
            }
            placeholder={t(lang === "vi" ? "theme.announcementPlaceholderVi" : "theme.announcementPlaceholderEn")}
            maxLength={240}
          />

          <AdminTextField
            label={t("theme.announcementLink")}
            hint={t("theme.announcementLinkHint")}
            value={value.announcementLink}
            onValueChange={(next) => onChange({ announcementLink: next })}
            placeholder="/collections"
          />
        </div>
      </section>
    </div>
  );
}

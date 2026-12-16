"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Flower2, Gift, Landmark, Leaf, Palette, Snowflake, Sparkles, Sun, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDateRangePicker,
  AdminField,
  AdminLangSwitch,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { ChristmasSnow } from "@/components/effects/ChristmasSnow";
import { DriftingSeeds } from "@/components/effects/DriftingSeeds";
import { FallingLeaves } from "@/components/effects/FallingLeaves";
import { FallingPetals } from "@/components/effects/FallingPetals";
import { FallingSnow } from "@/components/effects/FallingSnow";
import { SummerSunlight } from "@/components/effects/SummerSunlight";
import { TetBlossoms } from "@/components/effects/TetBlossoms";
import {
  SEASON_THEMES,
  type LinkedBankSummary,
  type SeasonTheme,
  type SiteBrandSettings,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";

/** Bảng màu & icon đại diện của từng chủ đề mùa */
const SEASON_PREVIEW: Record<
  SeasonTheme,
  { icon: LucideIcon; bg: string; glow: string; accent: string; soft: string }
> = {
  DEFAULT: { icon: Palette, bg: "#FAF7F5", glow: "rgba(128, 0, 32, 0.12)", accent: "#800020", soft: "#E2A79E" },
  SPRING: { icon: Flower2, bg: "#FDF4F5", glow: "rgba(184, 50, 84, 0.14)", accent: "#B83254", soft: "#F0C4CF" },
  SUMMER: { icon: Sun, bg: "#FBF9F3", glow: "rgba(154, 107, 39, 0.14)", accent: "#9A6B27", soft: "#E4CA96" },
  AUTUMN: { icon: Leaf, bg: "#FAF5EE", glow: "rgba(154, 52, 18, 0.14)", accent: "#9A3412", soft: "#DFB28F" },
  WINTER: { icon: Snowflake, bg: "#F5F6FA", glow: "rgba(43, 58, 103, 0.14)", accent: "#2B3A67", soft: "#C2CEE6" },
};

const EVENT_PREVIEW: Record<
  "tet" | "christmas",
  { icon: LucideIcon; bg: string; glow: string; accent: string; soft: string }
> = {
  tet: { icon: Sparkles, bg: "#FDF6EE", glow: "rgba(158, 27, 27, 0.16)", accent: "#9E1B1B", soft: "#E7A76B" },
  christmas: { icon: Gift, bg: "#FAF7F2", glow: "rgba(27, 77, 62, 0.15)", accent: "#1B4D3E", soft: "#C41E3A" },
};

/**
 * Thẻ Thông tin chung gộp 4 khối:
 * 1. Nhận diện thương hiệu
 * 2. Liên hệ & Showroom
 * 3. Tài khoản ngân hàng nhận tiền
 * 4. Chủ đề theo mùa
 */
export function BrandTab({
  brand,
  theme,
  bankSummary,
  onBrandChange,
  onThemeChange,
}: {
  brand: SiteBrandSettings;
  theme: SiteThemeSettings;
  bankSummary: LinkedBankSummary | null;
  onBrandChange: (patch: Partial<SiteBrandSettings>) => void;
  onThemeChange: (patch: Partial<SiteThemeSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const missingEn = !brand.nameEn.trim() || !brand.taglineEn.trim();
  const scheduleInvalid =
    Boolean(theme.scheduleStart && theme.scheduleEnd) && theme.scheduleStart > theme.scheduleEnd;

  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
      {/* Tiêu đề chung của thẻ + bộ đổi ngôn ngữ ở góc trên bên phải */}
      <header className="flex items-start justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-[#09090B]">{t("general.title")}</h2>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("general.description")}</p>
        </div>
        <AdminLangSwitch
          value={lang}
          onChange={setLang}
          label={t("langLabel")}
          status={missingEn ? { en: "missing" } : undefined}
          missingLabel={t("missingEn")}
        />
      </header>

      {/* 1. Nhận diện thương hiệu */}
      <div className="space-y-4 p-5">
        <AdminTextField
          clearable
          required={lang === "vi"}
          label={t(lang === "vi" ? "brand.nameVi" : "brand.nameEn")}
          value={lang === "vi" ? brand.nameVi : brand.nameEn}
          onValueChange={(next) => onBrandChange(lang === "vi" ? { nameVi: next } : { nameEn: next })}
          placeholder={t(lang === "vi" ? "brand.placeholder.nameVi" : "brand.placeholder.nameEn")}
          maxLength={80}
        />

        <AdminTextField
          clearable
          label={t(lang === "vi" ? "brand.taglineVi" : "brand.taglineEn")}
          value={lang === "vi" ? brand.taglineVi : brand.taglineEn}
          onValueChange={(next) => onBrandChange(lang === "vi" ? { taglineVi: next } : { taglineEn: next })}
          placeholder={t(lang === "vi" ? "brand.placeholder.taglineVi" : "brand.placeholder.taglineEn")}
          maxLength={160}
        />

        <AdminTextArea
          label={t(lang === "vi" ? "brand.footerSummaryVi" : "brand.footerSummaryEn")}
          rows={3}
          maxLength={400}
          value={lang === "vi" ? brand.footerSummaryVi : brand.footerSummaryEn}
          onValueChange={(next) =>
            onBrandChange(lang === "vi" ? { footerSummaryVi: next.slice(0, 400) } : { footerSummaryEn: next.slice(0, 400) })
          }
          placeholder={t(lang === "vi" ? "brand.placeholder.footerSummaryVi" : "brand.placeholder.footerSummaryEn")}
        />

        {/* Hàng Khoảng thời gian áp dụng (1/2) + Switch bật/tắt Sự kiện theo mùa (1/2) đặt trên Chủ đề theo mùa */}
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            label={t("theme.scheduleRange")}
            hint={t("theme.scheduleHint")}
            error={scheduleInvalid ? t("theme.scheduleError") : undefined}
          >
            <AdminDateRangePicker
              start={theme.scheduleStart}
              end={theme.scheduleEnd}
              invalid={scheduleInvalid}
              placeholder={t("theme.schedulePlaceholder")}
              onChange={({ start, end }) => onThemeChange({ scheduleStart: start, scheduleEnd: end })}
              className="h-10"
            />
          </AdminField>

          {/* Hai ô công tắc chia đôi cố định, đồng bộ chiều cao & nhãn với Khoảng thời gian áp dụng */}
          <div className="grid grid-cols-2 gap-3">
            <AdminField label={t("theme.announcementTitle")} hint={t("theme.announcementEnableHint")}>
              <label className="flex h-10 cursor-pointer items-center gap-2.5">
                <AdminSwitch
                  checked={theme.announcementEnabled}
                  onChange={(announcementEnabled) => onThemeChange({ announcementEnabled })}
                  label={t("theme.announcementEnable")}
                />
                <span
                  className={cn(
                    "truncate text-xs font-medium",
                    theme.announcementEnabled ? "text-[#09090B]" : "text-[#71717A]"
                  )}
                >
                  {t(theme.announcementEnabled ? "events.switchOn" : "events.switchOff")}
                </span>
              </label>
            </AdminField>

            {(theme.seasonTheme === "SPRING" || theme.seasonTheme === "WINTER") && (() => {
              const isSpring = theme.seasonTheme === "SPRING";
              const checked = isSpring ? theme.tetEvent.enabled : theme.christmasEvent.enabled;
              return (
                <AdminField
                  label={t(isSpring ? "events.tet.title" : "events.christmas.title")}
                  hint={t(isSpring ? "events.tet.description" : "events.christmas.description")}
                >
                  <label className="flex h-10 cursor-pointer items-center gap-2.5">
                    <AdminSwitch
                      checked={checked}
                      onChange={(enabled) =>
                        isSpring
                          ? onThemeChange({ tetEvent: { ...theme.tetEvent, enabled } })
                          : onThemeChange({ christmasEvent: { ...theme.christmasEvent, enabled } })
                      }
                      label={t(isSpring ? "events.tet.enable" : "events.christmas.enable")}
                    />
                    <span className={cn("truncate text-xs font-medium", checked ? "text-[#09090B]" : "text-[#71717A]")}>
                      {t(checked ? "events.switchOn" : "events.switchOff")}
                    </span>
                  </label>
                </AdminField>
              );
            })()}
          </div>
        </div>

        {/* Chủ đề theo mùa (5 ô trực quan có icon mùa & hiệu ứng rơi thật theo từng mùa) */}
        <AdminField label={t("theme.seasonTitle")} hint={t("theme.seasonDescription")}>
          <div role="radiogroup" aria-label={t("theme.seasonTitle")} className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {SEASON_THEMES.map((season) => {
              const selected = theme.seasonTheme === season;
              const activeEvent =
                season === "SPRING" && theme.tetEvent.enabled
                  ? "tet"
                  : season === "WINTER" && theme.christmasEvent.enabled
                    ? "christmas"
                    : null;
              const meta = activeEvent ? EVENT_PREVIEW[activeEvent] : SEASON_PREVIEW[season];
              const SeasonIcon = meta.icon;
              const seasonName = t(`theme.seasons.${season}.name`);
              const seasonHint = t(`theme.seasons.${season}.hint`);

              return (
                <AdminTooltip key={season} content={seasonHint}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onThemeChange({ seasonTheme: season })}
                    className={cn(
                      "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white text-left transition-all duration-200 outline-none hover:-translate-y-0.5 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-[#18181B]/20",
                      selected
                        ? "border-[#18181B] shadow-xs ring-1 ring-[#18181B]"
                        : "border-[#E4E4E7] hover:border-[#A1A1AA]"
                    )}
                  >
                    {/* Mảng mô phỏng không khí mùa kèm hiệu ứng rơi thật & icon mùa */}
                    <div
                      aria-hidden
                      className="relative flex h-[84px] w-full flex-col justify-between overflow-hidden border-b border-black/5 p-2.5 transition-colors duration-300"
                      style={{
                        backgroundColor: meta.bg,
                        backgroundImage: `radial-gradient(circle at 85% 20%, ${meta.glow}, transparent 68%)`,
                      }}
                    >
                      {/* Hiệu ứng rơi thật theo từng mùa */}
                      {season === "SPRING" &&
                        (theme.tetEvent.enabled ? (
                          <TetBlossoms depth="back" density={0.55} />
                        ) : (
                          <FallingPetals depth="back" density={0.55} />
                        ))}
                      {season === "SUMMER" && (
                        <>
                          <SummerSunlight depth="back" tone="sunlight" density={0.55} />
                          <DriftingSeeds depth="back" tone="warm" density={0.6} />
                        </>
                      )}
                      {season === "AUTUMN" && <FallingLeaves depth="back" density={0.55} />}
                      {season === "WINTER" &&
                        (theme.christmasEvent.enabled ? (
                          <ChristmasSnow depth="back" tone="champagne" density={0.55} />
                        ) : (
                          <FallingSnow depth="back" tone="icy" density={0.55} />
                        ))}

                      {/* Thanh đầu trang thu nhỏ */}
                      <div className="relative z-10 flex items-center justify-between">
                        <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: meta.accent }} />
                        {selected && (
                          <span className="grid size-4 place-items-center rounded-full bg-[#18181B] text-white">
                            <Check size={10} strokeWidth={3} />
                          </span>
                        )}
                      </div>

                      {/* Icon mùa ở góc dưới phải */}
                      <div className="relative z-10 flex items-end justify-between">
                        <div className="space-y-1">
                          <span className="block h-1 w-9 rounded-full opacity-75" style={{ backgroundColor: meta.soft }} />
                          <span className="block h-1 w-6 rounded-full opacity-55" style={{ backgroundColor: meta.soft }} />
                        </div>
                        <span
                          className={cn(
                            "grid size-7 place-items-center rounded-full backdrop-blur-[1px] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6",
                            selected && "scale-105"
                          )}
                          style={{ backgroundColor: meta.glow, color: meta.accent }}
                        >
                          <SeasonIcon size={15} strokeWidth={2} />
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                      <span
                        className={cn(
                          "truncate text-xs",
                          selected ? "font-semibold text-[#09090B]" : "font-medium text-[#52525B] group-hover:text-[#09090B]"
                        )}
                      >
                        {seasonName}
                      </span>
                    </div>
                  </button>
                </AdminTooltip>
              );
            })}
          </div>
        </AdminField>
      </div>

      {/* 2. Tài khoản ngân hàng nhận tiền (Single Source of Truth tại Vận chuyển & thanh toán) */}
      <div className="space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46]">
              <Landmark size={16} aria-hidden />
            </span>
            <div>
              <h3 className="text-body font-semibold text-[#09090B]">{t("brand.bankTitle")}</h3>
              <p className="text-xs text-[#71717A]">{t("brand.bankDescription")}</p>
            </div>
          </div>
          <Link href="/admin/settings/shipping-payment" className={ADMIN_SECONDARY_BUTTON_CLASS}>
            {t("brand.bankEditLink")} <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>

        {bankSummary ? (
          <dl className="grid gap-3 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[#71717A]">{t("brand.bankName")}</dt>
              <dd className="mt-1 font-medium text-[#09090B]">{bankSummary.bankName || "—"}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">{t("brand.bankAccountNumber")}</dt>
              <dd className="mt-1 font-mono font-medium text-[#09090B] tabular-nums">
                {bankSummary.accountNumber || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[#71717A]">{t("brand.bankAccountHolder")}</dt>
              <dd className="mt-1 font-medium text-[#09090B]">{bankSummary.accountHolder || "—"}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-xs text-[#71717A]">{t("brand.bankEmpty")}</p>
        )}
      </div>
    </section>
  );
}

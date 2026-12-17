"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Flower2, Gift, Landmark, Leaf, Palette, Snowflake, Sun, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDateRangePicker,
  AdminField,
  AdminFilterSelect,
  AdminImageSlot,
  AdminLangSwitch,
  AdminMediaGroup,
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
  EFFECT_INTENSITIES,
  SEASON_THEMES,
  type LinkedBankSummary,
  type SeasonTheme,
  type SiteBrandSettings,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";

const BRAND_IMAGES = [
  { field: "logoLightUrl", label: "logoLight", fallback: "/logo.png" },
  { field: "logoDarkUrl", label: "logoDark", fallback: "/logo.png" },
  { field: "faviconUrl", label: "favicon", fallback: "/icon.png" },
] as const;

/** Bảng màu & icon đại diện của từng chủ đề mùa */
const SEASON_PREVIEW: Record<
  SeasonTheme,
  { icon: LucideIcon; bg: string; glow: string; accent: string; soft: string; swatches: [string, string, string, string] }
> = {
  DEFAULT: {
    icon: Palette,
    bg: "#FAF7F5",
    glow: "rgba(128, 0, 32, 0.12)",
    accent: "#800020",
    soft: "#E2A79E",
    swatches: ["#FAF7F5", "#800020", "#E2A79E", "#2A2525"],
  },
  SPRING: {
    icon: Flower2,
    bg: "#FCF9F8",
    glow: "rgba(158, 59, 82, 0.14)",
    accent: "#9E3B52",
    soft: "#DFA1A8",
    swatches: ["#FCF9F8", "#9E3B52", "#DFA1A8", "#33262A"],
  },
  SUMMER: {
    icon: Sun,
    bg: "#FCFBF8",
    glow: "rgba(173, 83, 20, 0.14)",
    accent: "#AD5314",
    soft: "#E0A84B",
    swatches: ["#FCFBF8", "#AD5314", "#E0A84B", "#2B2118"],
  },
  AUTUMN: {
    icon: Leaf,
    bg: "#FAF5EE",
    glow: "rgba(154, 52, 18, 0.14)",
    accent: "#9A3412",
    soft: "#D9A066",
    swatches: ["#FAF5EE", "#7C2D12", "#9A3412", "#33231A"],
  },
  WINTER: {
    icon: Snowflake,
    bg: "#FAF9F6",
    glow: "rgba(37, 52, 79, 0.14)",
    accent: "#25344F",
    soft: "#C8B08A",
    swatches: ["#FAF9F6", "#25344F", "#C8B08A", "#232326"],
  },
};

const EVENT_PREVIEW: Record<
  "tet" | "christmas",
  { icon: LucideIcon; bg: string; glow: string; accent: string; soft: string; swatches: [string, string, string, string] }
> = {
  tet: {
    icon: Flower2,
    bg: "#FFFBF4",
    glow: "rgba(200, 16, 46, 0.16)",
    accent: "#C8102E",
    soft: "#E2AE3B",
    swatches: ["#FFFBF4", "#C8102E", "#E2AE3B", "#2D1914"],
  },
  christmas: {
    icon: Gift,
    bg: "#F2F7F4",
    glow: "rgba(22, 91, 64, 0.16)",
    accent: "#C41E3A",
    soft: "#165B40",
    swatches: ["#F2F7F4", "#C41E3A", "#165B40", "#182E23"],
  },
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
        <div className="flex gap-4">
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
        </div>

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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {BRAND_IMAGES.map(({ field, label, fallback }) => (
            <AdminMediaGroup key={field} title={t(`brand.${label}`)}>
              <AdminImageSlot
                value={brand[field] ?? ""}
                fallback={field === "logoDarkUrl" ? brand.logoLightUrl || fallback : fallback}
                onChange={(url) => onBrandChange({ [field]: url || null })}
                aspectClass="h-28"
                className="[&_img]:object-contain [&_img]:p-3"
                uploadingText={t("brand.uploading")}
              />
              <p className="mt-1.5 text-xs text-[#71717A]">{t(`brand.${label}Hint`)}</p>
            </AdminMediaGroup>
          ))}
        </div>

        {/* Chủ đề theo mùa (5 ô trực quan có bảng màu dot, icon mùa & hiệu ứng rơi thật theo từng mùa) */}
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

                      {/* 4 chấm bảng màu ở góc dưới trái + Icon mùa ở góc dưới phải */}
                      <div className="relative z-10 flex items-end justify-between gap-1.5">
                        <div className="inline-flex items-center gap-1">
                          {meta.swatches.map((hex, index) => (
                            <span
                              key={`${hex}-${index}`}
                              className="size-2.5 rounded-full ring-1 ring-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-full backdrop-blur-[1px] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6",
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

        <div className="sm:max-w-sm">
          <AdminFilterSelect
            label={t("theme.effectIntensity")}
            value={theme.effectIntensity}
            options={EFFECT_INTENSITIES.map((value) => ({ value, label: t(`theme.intensities.${value}`) }))}
            onChange={(effectIntensity) => onThemeChange({ effectIntensity })}
          />
        </div>

        {/* Khoảng thời gian áp dụng đặt ngay dưới Chủ đề theo mùa */}
        <div className="sm:max-w-sm">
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
        </div>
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

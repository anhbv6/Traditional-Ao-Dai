"use client";

import { useState } from "react";
import { ArrowUpRight, Flower2, Landmark, Leaf, Palette, Snowflake, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_LANGS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDateRangePicker,
  AdminField,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  SEASON_THEMES,
  type LinkedBankSummary,
  type SeasonTheme,
  type SiteBrandSettings,
  type SiteThemeSettings,
} from "../../types/siteSettings.types";

const SEASON_META: Record<
  SeasonTheme,
  { icon: typeof Palette; swatches: [string, string, string] }
> = {
  DEFAULT: { icon: Palette, swatches: ["#FAF7F5", "#800020", "#E2A79E"] },
  SPRING: { icon: Flower2, swatches: ["#FDF4F5", "#B83254", "#E5989B"] },
  SUMMER: { icon: Sun, swatches: ["#FBF9F3", "#9A6B27", "#D9B36C"] },
  AUTUMN: { icon: Leaf, swatches: ["#FAF5EE", "#9A3412", "#B45309"] },
  WINTER: { icon: Snowflake, swatches: ["#F5F6FA", "#2B3A67", "#C6A87D"] },
};

const EVENT_SWATCHES: Record<"tet" | "christmas", [string, string, string]> = {
  tet: ["#FDF6EE", "#9E1B1B", "#D97706"],
  christmas: ["#FAF7F2", "#1B4D3E", "#C41E3A"],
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
  const languageSelector = {
    value: lang,
    languages: ADMIN_CONTENT_LANGS,
    label: t("langLabel"),
    onChange: setLang,
    missing: missingEn ? { languages: ["en"] as const, label: t("missingEn") } : undefined,
  };
  const scheduleInvalid =
    Boolean(theme.scheduleStart && theme.scheduleEnd) && theme.scheduleStart > theme.scheduleEnd;

  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
      {/* Tiêu đề chung của thẻ */}
      <header className="px-5 py-4">
        <h2 className="text-lg font-semibold text-[#09090B]">{t("general.title")}</h2>
        <p className="mt-0.5 text-xs text-[#71717A]">{t("general.description")}</p>
      </header>

      {/* 1. Nhận diện thương hiệu */}
      <div className="space-y-4 p-5">
        {/* <div>
          <h3 className="text-body font-semibold text-[#09090B]">{t("brand.identityTitle")}</h3>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("brand.identityDescription")}</p>
        </div> */}

        <AdminTextField
          clearable
          required={lang === "vi"}
          label={t(lang === "vi" ? "brand.nameVi" : "brand.nameEn")}
          value={lang === "vi" ? brand.nameVi : brand.nameEn}
          onValueChange={(next) => onBrandChange(lang === "vi" ? { nameVi: next } : { nameEn: next })}
          placeholder={t("brand.placeholder.name")}
          maxLength={80}
          languageSelector={languageSelector}
        />

        <AdminTextField
          clearable
          label={t(lang === "vi" ? "brand.taglineVi" : "brand.taglineEn")}
          value={lang === "vi" ? brand.taglineVi : brand.taglineEn}
          onValueChange={(next) => onBrandChange(lang === "vi" ? { taglineVi: next } : { taglineEn: next })}
          placeholder={t("brand.placeholder.tagline")}
          maxLength={160}
        />

        <AdminTextArea
          key={`footer-${lang}`}
          label={t(lang === "vi" ? "brand.footerSummaryVi" : "brand.footerSummaryEn")}
          rows={3}
          maxLength={400}
          value={lang === "vi" ? brand.footerSummaryVi : brand.footerSummaryEn}
          onChange={(event) =>
            onBrandChange(
              lang === "vi"
                ? { footerSummaryVi: event.target.value.slice(0, 400) }
                : { footerSummaryEn: event.target.value.slice(0, 400) }
            )
          }
          placeholder={t("brand.placeholder.footerSummary")}
        />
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

      {/* 3. Chủ đề theo mùa */}
      <div className="space-y-4 p-5">
        <div>
          <h3 className="text-body font-semibold text-[#09090B]">{t("theme.seasonTitle")}</h3>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("theme.seasonDescription")}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SEASON_THEMES.map((season) => {
            const meta = SEASON_META[season];
            const Icon = meta.icon;
            const selected = theme.seasonTheme === season;
            const swatches =
              season === "SPRING" && theme.tetEvent.enabled
                ? EVENT_SWATCHES.tet
                : season === "WINTER" && theme.christmasEvent.enabled
                  ? EVENT_SWATCHES.christmas
                  : meta.swatches;
            return (
              <button
                key={season}
                type="button"
                onClick={() => onThemeChange({ seasonTheme: season })}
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
                    {swatches.map((hex) => (
                      <span
                        key={hex}
                        aria-hidden
                        className="size-3.5 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                </div>
                <span className="mt-2.5 text-sm font-semibold text-[#09090B]">
                  {t(`theme.seasons.${season}.name`)}
                </span>
                <span className="mt-0.5 text-xs text-[#71717A]">{t(`theme.seasons.${season}.hint`)}</span>
              </button>
            );
          })}
        </div>

        {/* Lịch áp dụng tự động (Range Date 2 lịch nối tiếp) */}
        <div className="pt-1">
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
            />
          </AdminField>
        </div>
      </div>
    </section>
  );
}

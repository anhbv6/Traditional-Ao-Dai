"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ArrowUpRight, ImagePlus, Landmark, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { uploadImageApi } from "@/features/upload";
import {
  ADMIN_CARD_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminLangSwitch,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { type LinkedBankSummary, type SiteBrandSettings } from "../../types/siteSettings.types";

function BrandImageUpload({
  label,
  hint,
  url,
  onChange,
}: {
  label: string;
  hint: string;
  url: string | null;
  onChange: (url: string | null) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const notify = useNotify();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return notify.error("ONLY_IMAGE_FILES_ALLOWED");
    if (file.size > MAX_IMAGE_BYTES) return notify.error("FILE_TOO_LARGE");
    setUploading(true);
    try {
      const res = await uploadImageApi(file, "general");
      onChange(res.data.url);
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-[#09090B]">{label}</p>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] p-2">
        {url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- logo / favicon do admin tải lên */}
            <img src={url} alt={label} className="max-h-full max-w-full object-contain" />
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label={t("brand.removeImage")}
              className="absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full bg-white/90 text-[#3F3F46] shadow-2xs hover:text-[#09090B]"
            >
              <X size={13} aria-hidden />
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="flex size-full cursor-pointer flex-col items-center justify-center gap-1 text-xs text-[#71717A] hover:text-[#09090B]"
          >
            {uploading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <ImagePlus size={16} aria-hidden />}
            <span>{uploading ? t("brand.uploading") : t("brand.upload")}</span>
          </button>
        )}
      </div>
      <p className="text-xs text-[#71717A]">{hint}</p>
    </div>
  );
}

/** Tab Thông tin tiệm, địa chỉ showroom, nhận diện thương hiệu và liên kết tài khoản ngân hàng */
export function BrandTab({
  value,
  bankSummary,
  lang,
  onLangChange,
  onChange,
}: {
  value: SiteBrandSettings;
  bankSummary: LinkedBankSummary | null;
  lang: AdminContentLang;
  onLangChange: (lang: AdminContentLang) => void;
  onChange: (patch: Partial<SiteBrandSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const missingEn = !value.nameEn.trim() || !value.addressEn.trim() || !value.taglineEn.trim();

  return (
    <div className="space-y-5">
      {/* Nhận diện thương hiệu */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#F4F4F5] pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#09090B]">{t("brand.identityTitle")}</h2>
            <p className="mt-0.5 text-xs text-[#71717A]">{t("brand.identityDescription")}</p>
          </div>
          <AdminLangSwitch
            value={lang}
            onChange={onLangChange}
            label={t("langLabel")}
            status={missingEn ? { en: "missing" } : undefined}
            missingLabel={t("missingEn")}
          />
        </header>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminTextField
              required={lang === "vi"}
              label={t(lang === "vi" ? "brand.nameVi" : "brand.nameEn")}
              value={lang === "vi" ? value.nameVi : value.nameEn}
              onValueChange={(next) => onChange(lang === "vi" ? { nameVi: next } : { nameEn: next })}
              placeholder={t("brand.placeholder.name")}
              maxLength={80}
            />
            <AdminTextField
              label={t(lang === "vi" ? "brand.taglineVi" : "brand.taglineEn")}
              value={lang === "vi" ? value.taglineVi : value.taglineEn}
              onValueChange={(next) => onChange(lang === "vi" ? { taglineVi: next } : { taglineEn: next })}
              placeholder={t("brand.placeholder.tagline")}
              maxLength={160}
            />
          </div>

          <AdminTextArea
            key={`footer-${lang}`}
            label={t(lang === "vi" ? "brand.footerSummaryVi" : "brand.footerSummaryEn")}
            rows={3}
            maxLength={400}
            value={lang === "vi" ? value.footerSummaryVi : value.footerSummaryEn}
            onChange={(event) =>
              onChange(
                lang === "vi"
                  ? { footerSummaryVi: event.target.value.slice(0, 400) }
                  : { footerSummaryEn: event.target.value.slice(0, 400) }
              )
            }
            placeholder={t("brand.placeholder.footerSummary")}
          />

          <div className="grid gap-4 border-t border-[#F4F4F5] pt-4 sm:grid-cols-3">
            <BrandImageUpload
              label={t("brand.logoLight")}
              hint={t("brand.logoLightHint")}
              url={value.logoLightUrl}
              onChange={(logoLightUrl) => onChange({ logoLightUrl })}
            />
            <BrandImageUpload
              label={t("brand.logoDark")}
              hint={t("brand.logoDarkHint")}
              url={value.logoDarkUrl}
              onChange={(logoDarkUrl) => onChange({ logoDarkUrl })}
            />
            <BrandImageUpload
              label={t("brand.favicon")}
              hint={t("brand.faviconHint")}
              url={value.faviconUrl}
              onChange={(faviconUrl) => onChange({ faviconUrl })}
            />
          </div>
        </div>
      </section>

      {/* Liên hệ & Showroom */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-4 border-b border-[#F4F4F5] pb-3">
          <h2 className="text-lg font-semibold text-[#09090B]">{t("brand.contactTitle")}</h2>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("brand.contactDescription")}</p>
        </header>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminTextField
              label={t("brand.hotline")}
              value={value.hotline}
              onValueChange={(hotline) => onChange({ hotline })}
              placeholder="0909 123 456"
              maxLength={40}
            />
            <AdminTextField
              label={t("brand.supportEmail")}
              type="email"
              value={value.supportEmail}
              onValueChange={(supportEmail) => onChange({ supportEmail })}
              placeholder="chamsoctiem@tiemthiencanh.vn"
              maxLength={120}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <AdminTextField
              label={t(lang === "vi" ? "brand.workingHoursVi" : "brand.workingHoursEn")}
              value={lang === "vi" ? value.workingHoursVi : value.workingHoursEn}
              onValueChange={(next) => onChange(lang === "vi" ? { workingHoursVi: next } : { workingHoursEn: next })}
              placeholder={t("brand.placeholder.workingHours")}
              maxLength={120}
            />
            <AdminTextField
              label={t("brand.taxCode")}
              hint={t("brand.taxCodeHint")}
              value={value.taxCode}
              onValueChange={(taxCode) => onChange({ taxCode })}
              placeholder={t("brand.placeholder.taxCode")}
              maxLength={40}
            />
          </div>

          <AdminTextField
            label={t(lang === "vi" ? "brand.addressVi" : "brand.addressEn")}
            value={lang === "vi" ? value.addressVi : value.addressEn}
            onValueChange={(next) => onChange(lang === "vi" ? { addressVi: next } : { addressEn: next })}
            placeholder={t("brand.placeholder.address")}
            maxLength={240}
          />

          <AdminTextField
            label={t("brand.googleMapsUrl")}
            hint={t("brand.googleMapsHint")}
            value={value.googleMapsUrl}
            onValueChange={(googleMapsUrl) => onChange({ googleMapsUrl })}
            placeholder="https://maps.google.com/..."
            maxLength={500}
          />
        </div>
      </section>

      {/* Tham chiếu tài khoản ngân hàng (Single Source of Truth tại Vận chuyển & thanh toán) */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#F4F4F5] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46]">
              <Landmark size={16} aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-[#09090B]">{t("brand.bankTitle")}</h2>
              <p className="text-xs text-[#71717A]">{t("brand.bankDescription")}</p>
            </div>
          </div>
          <Link href="/admin/settings/shipping-payment" className={ADMIN_SECONDARY_BUTTON_CLASS}>
            {t("brand.bankEditLink")} <ArrowUpRight size={15} aria-hidden />
          </Link>
        </header>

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
      </section>
    </div>
  );
}

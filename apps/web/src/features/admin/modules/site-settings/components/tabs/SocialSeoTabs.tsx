"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { AlertTriangle, ImagePlus, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { uploadImageApi } from "@/features/upload";
import {
  ADMIN_CARD_CLASS,
  AdminLangSwitch,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { type SiteSeoOpsSettings, type SiteSocialSettings } from "../../types/siteSettings.types";

/** Tab Mạng xã hội & Kênh tư vấn trực tuyến */
export function SocialTab({
  value,
  onChange,
}: {
  value: SiteSocialSettings;
  onChange: (patch: Partial<SiteSocialSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");

  return (
    <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
      <header className="mb-4 border-b border-[#F4F4F5] pb-3">
        <h2 className="text-lg font-semibold text-[#09090B]">{t("social.title")}</h2>
        <p className="mt-0.5 text-xs text-[#71717A]">{t("social.description")}</p>
      </header>

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminTextField
            label="Facebook"
            value={value.facebookUrl}
            onValueChange={(facebookUrl) => onChange({ facebookUrl })}
            placeholder="https://facebook.com/tiemthiencanh"
            maxLength={500}
          />
          <AdminTextField
            label="Instagram"
            value={value.instagramUrl}
            onValueChange={(instagramUrl) => onChange({ instagramUrl })}
            placeholder="https://instagram.com/tiemthiencanh"
            maxLength={500}
          />
          <AdminTextField
            label="TikTok"
            value={value.tiktokUrl}
            onValueChange={(tiktokUrl) => onChange({ tiktokUrl })}
            placeholder="https://tiktok.com/@tiemthiencanh"
            maxLength={500}
          />
          <AdminTextField
            label="YouTube"
            value={value.youtubeUrl}
            onValueChange={(youtubeUrl) => onChange({ youtubeUrl })}
            placeholder="https://youtube.com/@tiemthiencanh"
            maxLength={500}
          />
          <AdminTextField
            label="Zalo OA"
            value={value.zaloUrl}
            onValueChange={(zaloUrl) => onChange({ zaloUrl })}
            placeholder="https://zalo.me/..."
            maxLength={500}
          />
          <AdminTextField
            label="Messenger"
            value={value.messengerUrl}
            onValueChange={(messengerUrl) => onChange({ messengerUrl })}
            placeholder="https://m.me/..."
            maxLength={500}
          />
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-4 border-t border-[#F4F4F5] pt-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("social.floatingChat")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("social.floatingChatHint")}</span>
          </span>
          <AdminSwitch
            checked={value.floatingChatEnabled}
            onChange={(floatingChatEnabled) => onChange({ floatingChatEnabled })}
            label={t("social.floatingChat")}
          />
        </label>
      </div>
    </section>
  );
}

/** Tab SEO mặc định & Chế độ bảo trì hệ thống */
export function SeoOpsTab({
  value,
  lang,
  onLangChange,
  onChange,
}: {
  value: SiteSeoOpsSettings;
  lang: AdminContentLang;
  onLangChange: (lang: AdminContentLang) => void;
  onChange: (patch: Partial<SiteSeoOpsSettings>) => void;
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
      onChange({ ogImageUrl: res.data.url });
    } catch (error) {
      notify.error(error, "IMAGE_UPLOAD_FAILED");
    } finally {
      setUploading(false);
    }
  };

  const missingEn = !value.metaTitleEn.trim() || !value.metaDescriptionEn.trim();

  return (
    <div className="space-y-5">
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#F4F4F5] pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[#09090B]">{t("seo.title")}</h2>
            <p className="mt-0.5 text-xs text-[#71717A]">{t("seo.description")}</p>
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
          <AdminTextField
            label={t(lang === "vi" ? "seo.metaTitleVi" : "seo.metaTitleEn")}
            value={lang === "vi" ? value.metaTitleVi : value.metaTitleEn}
            onValueChange={(next) => onChange(lang === "vi" ? { metaTitleVi: next } : { metaTitleEn: next })}
            placeholder={t("seo.placeholder.metaTitle")}
            maxLength={120}
          />
          <AdminTextArea
            key={`seo-desc-${lang}`}
            label={t(lang === "vi" ? "seo.metaDescriptionVi" : "seo.metaDescriptionEn")}
            rows={3}
            maxLength={320}
            showCount
            countPosition="inside"
            value={lang === "vi" ? value.metaDescriptionVi : value.metaDescriptionEn}
            onChange={(event) =>
              onChange(
                lang === "vi"
                  ? { metaDescriptionVi: event.target.value.slice(0, 320) }
                  : { metaDescriptionEn: event.target.value.slice(0, 320) }
              )
            }
            placeholder={t("seo.placeholder.metaDescription")}
          />

          <div className="space-y-1.5">
            <p className="text-sm font-medium text-[#09090B]">{t("seo.ogImage")}</p>
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
            <div className="relative aspect-[1200/630] max-w-md overflow-hidden rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA]">
              {value.ogImageUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh OG mặc định do admin tải lên */}
                  <img src={value.ogImageUrl} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => onChange({ ogImageUrl: null })}
                    aria-label={t("brand.removeImage")}
                    className="absolute right-2 top-2 grid size-7 cursor-pointer place-items-center rounded-full bg-white/90 text-[#3F3F46] shadow-2xs hover:text-[#09090B]"
                  >
                    <X size={14} aria-hidden />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => inputRef.current?.click()}
                  className="flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 text-xs text-[#71717A] hover:text-[#09090B]"
                >
                  {uploading ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <ImagePlus size={18} aria-hidden />}
                  <span>{uploading ? t("brand.uploading") : t("seo.uploadOg")}</span>
                </button>
              )}
            </div>
            <p className="text-xs text-[#71717A]">{t("seo.ogImageHint")}</p>
          </div>
        </div>
      </section>

      {/* Chế độ bảo trì */}
      <section className={cn(ADMIN_CARD_CLASS, "p-5")}>
        <header className="mb-4 border-b border-[#F4F4F5] pb-3">
          <h2 className="text-lg font-semibold text-[#09090B]">{t("seo.maintenanceTitle")}</h2>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("seo.maintenanceDescription")}</p>
        </header>

        <div className="space-y-4">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("seo.maintenanceToggle")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("seo.maintenanceToggleHint")}</span>
            </span>
            <AdminSwitch
              checked={value.maintenanceMode}
              onChange={(maintenanceMode) => onChange({ maintenanceMode })}
              label={t("seo.maintenanceToggle")}
            />
          </label>

          {value.maintenanceMode && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
              <span>{t("seo.maintenanceWarning")}</span>
            </div>
          )}

          <AdminTextArea
            key={`maint-${lang}`}
            label={t(lang === "vi" ? "seo.maintenanceMessageVi" : "seo.maintenanceMessageEn")}
            rows={3}
            maxLength={400}
            value={lang === "vi" ? value.maintenanceMessageVi : value.maintenanceMessageEn}
            onChange={(event) =>
              onChange(
                lang === "vi"
                  ? { maintenanceMessageVi: event.target.value.slice(0, 400) }
                  : { maintenanceMessageEn: event.target.value.slice(0, 400) }
              )
            }
            placeholder={t("seo.placeholder.maintenanceMessage")}
          />
        </div>
      </section>
    </div>
  );
}

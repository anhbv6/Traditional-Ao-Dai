"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronDown, ImagePlus, Loader2, MapPin, Plus, Sparkles, Star, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAX_IMAGE_BYTES } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { uploadImageApi } from "@/features/upload";
import { cn } from "@/lib/utils";
import {
  ADMIN_CONTENT_LANGS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDateRangePicker,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminLangSwitch,
  AdminSearchSelect,
  AdminStatusText,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { getSiteLocationWardsAction } from "../../actions/siteSettings.actions";
import { formatLocationAddress } from "../../data/siteSettings.defaults";
import {
  EFFECT_INTENSITIES,
  type EffectIntensity,
  type SeasonalEventConfig,
  type SiteBrandSettings,
  type SiteProvinceOption,
  type SiteSeoOpsSettings,
  type SiteSocialSettings,
  type SiteThemeSettings,
  type StoreLocation,
} from "../../types/siteSettings.types";

/** Dialog Tùy chọn nâng cao: ClickSpark, Hiệu ứng rơi theo mùa, Dark Mode, Nút chat nổi, Chế độ bảo trì */
export function AdvancedOptionsDialog({
  open,
  onOpenChange,
  theme,
  social,
  seo,
  onThemeChange,
  onSocialChange,
  onSeoChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: SiteThemeSettings;
  social: SiteSocialSettings;
  seo: SiteSeoOpsSettings;
  onThemeChange: (patch: Partial<SiteThemeSettings>) => void;
  onSocialChange: (patch: Partial<SiteSocialSettings>) => void;
  onSeoChange: (patch: Partial<SiteSeoOpsSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("options.advancedTitle")}
      description={t("options.advancedDescription")}
      size="lg"
      footer={
        <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
          {t("options.done")}
        </button>
      }
    >
      <div className="divide-y divide-dashed divide-[#E4E4E7]">
        <label className="flex cursor-pointer items-start justify-between gap-4 pb-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("theme.clickSpark")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.clickSparkHint")}</span>
          </span>
          <AdminSwitch
            checked={theme.clickSparkEnabled}
            onChange={(clickSparkEnabled) => onThemeChange({ clickSparkEnabled })}
            label={t("theme.clickSpark")}
          />
        </label>

        <div className="space-y-3 py-4">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-medium text-[#09090B]">
                <Sparkles size={14} className="text-[#52525B]" aria-hidden />
                {t("theme.seasonalEffect")}
              </span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.seasonalEffectHint")}</span>
            </span>
            <AdminSwitch
              checked={theme.seasonalEffectEnabled}
              onChange={(seasonalEffectEnabled) => onThemeChange({ seasonalEffectEnabled })}
              label={t("theme.seasonalEffect")}
            />
          </label>

          {theme.seasonalEffectEnabled && (
            <AdminField label={t("theme.effectIntensity")} hint={t("theme.effectIntensityHint")}>
              <AdminFilterSelect<EffectIntensity>
                value={theme.effectIntensity}
                onChange={(effectIntensity) => onThemeChange({ effectIntensity })}
                options={EFFECT_INTENSITIES.map((level) => ({
                  value: level,
                  label: t(`theme.intensities.${level}`),
                }))}
                className="w-full"
              />
            </AdminField>
          )}
        </div>

        <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("theme.allowDarkMode")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.allowDarkModeHint")}</span>
          </span>
          <AdminSwitch
            checked={theme.allowDarkMode}
            onChange={(allowDarkMode) => onThemeChange({ allowDarkMode })}
            label={t("theme.allowDarkMode")}
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-4 py-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("social.floatingChat")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("social.floatingChatHint")}</span>
          </span>
          <AdminSwitch
            checked={social.floatingChatEnabled}
            onChange={(floatingChatEnabled) => onSocialChange({ floatingChatEnabled })}
            label={t("social.floatingChat")}
          />
        </label>

        {/* Chế độ bảo trì cửa hàng */}
        <div className="space-y-3 pt-4">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#09090B]">{t("seo.maintenanceToggle")}</span>
              <span className="mt-0.5 block text-xs text-[#71717A]">{t("seo.maintenanceToggleHint")}</span>
            </span>
            <AdminSwitch
              checked={seo.maintenanceMode}
              onChange={(maintenanceMode) => onSeoChange({ maintenanceMode })}
              label={t("seo.maintenanceToggle")}
            />
          </label>

          {seo.maintenanceMode && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
                <span>{t("seo.maintenanceWarning")}</span>
              </div>

              <div className="flex items-center justify-end">
                <AdminLangSwitch
                  value={lang}
                  onChange={setLang}
                  label={t("langLabel")}
                  status={!seo.maintenanceMessageEn.trim() ? { en: "missing" } : undefined}
                  missingLabel={t("missingEn")}
                />
              </div>

              <AdminTextArea
                key={`maint-${lang}`}
                label={t(lang === "vi" ? "seo.maintenanceMessageVi" : "seo.maintenanceMessageEn")}
                rows={3}
                maxLength={400}
                value={lang === "vi" ? seo.maintenanceMessageVi : seo.maintenanceMessageEn}
                onChange={(event) =>
                  onSeoChange(
                    lang === "vi"
                      ? { maintenanceMessageVi: event.target.value.slice(0, 400) }
                      : { maintenanceMessageEn: event.target.value.slice(0, 400) }
                  )
                }
                placeholder={t("seo.placeholder.maintenanceMessage")}
              />
            </div>
          )}
        </div>
      </div>
    </AdminDialog>
  );
}

/** Dialog Mạng xã hội & kênh tư vấn */
export function SocialChannelsDialog({
  open,
  onOpenChange,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteSocialSettings;
  onChange: (patch: Partial<SiteSocialSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("social.title")}
      description={t("social.description")}
      size="xl"
      footer={
        <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
          {t("options.done")}
        </button>
      }
    >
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
    </AdminDialog>
  );
}

/** Dialog Thanh thông báo đầu trang */
export function AnnouncementBarDialog({
  open,
  onOpenChange,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteThemeSettings;
  onChange: (patch: Partial<SiteThemeSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("theme.announcementTitle")}
      description={t("theme.announcementDescription")}
      size="lg"
      footer={
        <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
          {t("options.done")}
        </button>
      }
    >
      <div className="space-y-4">
        <label className="flex cursor-pointer items-start justify-between gap-4 border-b border-dashed border-[#E4E4E7] pb-4">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[#09090B]">{t("theme.announcementEnable")}</span>
            <span className="mt-0.5 block text-xs text-[#71717A]">{t("theme.announcementEnableHint")}</span>
          </span>
          <AdminSwitch
            checked={value.announcementEnabled}
            onChange={(announcementEnabled) => onChange({ announcementEnabled })}
            label={t("theme.announcementEnable")}
          />
        </label>

        <AdminTextField
          clearable
          label={t(lang === "vi" ? "theme.announcementTextVi" : "theme.announcementTextEn")}
          value={lang === "vi" ? value.announcementVi : value.announcementEn}
          onValueChange={(next) =>
            onChange(lang === "vi" ? { announcementVi: next } : { announcementEn: next })
          }
          placeholder={t(lang === "vi" ? "theme.announcementPlaceholderVi" : "theme.announcementPlaceholderEn")}
          maxLength={240}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("langLabel"),
            onChange: setLang,
            missing: !value.announcementEn.trim() ? { languages: ["en"], label: t("missingEn") } : undefined,
          }}
        />

        <AdminTextField
          label={t("theme.announcementLink")}
          hint={t("theme.announcementLinkHint")}
          value={value.announcementLink}
          onValueChange={(announcementLink) => onChange({ announcementLink })}
          placeholder="/collections"
        />
      </div>
    </AdminDialog>
  );
}

function LocationEditorCard({
  location,
  provinces,
  lang,
  languageSelector,
  expanded,
  canDelete,
  onToggleExpand,
  onSetPrimary,
  onDelete,
  onChange,
}: {
  location: StoreLocation;
  provinces: SiteProvinceOption[];
  lang: AdminContentLang;
  languageSelector: {
    value: AdminContentLang;
    languages: typeof ADMIN_CONTENT_LANGS;
    label: string;
    onChange: (lang: AdminContentLang) => void;
    missing?: { languages: readonly AdminContentLang[]; label: string };
  };
  expanded: boolean;
  canDelete: boolean;
  onToggleExpand: () => void;
  onSetPrimary: () => void;
  onDelete: () => void;
  onChange: (patch: Partial<StoreLocation>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const selectedProvince = provinces.find((item) => item.code === location.provinceCode) ?? null;

  const wardsQuery = useQuery({
    queryKey: ["admin-site-location-wards", selectedProvince?.apiCode ?? 0],
    enabled: expanded && Boolean(selectedProvince?.apiCode),
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      if (!selectedProvince) return [];
      const res = await getSiteLocationWardsAction({ apiCode: selectedProvince.apiCode });
      return res.success ? res.data : [];
    },
  });

  const wards = wardsQuery.data ?? [];
  const fullAddress = formatLocationAddress(location, lang);
  const displayName = (lang === "en" ? location.nameEn || location.nameVi : location.nameVi || location.nameEn).trim();

  const active = location.isPrimary ? true : location.isActive;

  return (
    <li
      className={cn(
        "overflow-hidden rounded-xl border transition-colors",
        active ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-[#FAFAFA]/70"
      )}
    >
      <div className="flex items-center gap-2 px-3.5 py-3">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
        >
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full border",
              active
                ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
            )}
          >
            <MapPin size={15} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className={cn("text-sm font-medium", active ? "text-[#09090B]" : "text-[#71717A]")}>
                {displayName || t("brand.locations.unnamed")}
              </span>
              {location.isPrimary ? (
                <span className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 text-2xs font-medium text-[#18181B]">
                  {t("brand.locations.primaryBadge")}
                </span>
              ) : !active ? (
                <AdminStatusText tone="neutral">{t("brand.locations.inactiveBadge")}</AdminStatusText>
              ) : null}
            </span>
            <span className="mt-0.5 block truncate text-xs text-[#71717A]">
              {fullAddress || t("brand.locations.addressEmpty")}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {!location.isPrimary && (
            <button
              type="button"
              onClick={onSetPrimary}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
            >
              <Star size={12} aria-hidden />
              <span className="hidden sm:inline">{t("brand.locations.setPrimary")}</span>
            </button>
          )}
          {location.isPrimary ? (
            <AdminTooltip content={t("brand.locations.primaryAlwaysActive")}>
              <span className="inline-flex">
                <AdminSwitch
                  checked
                  disabled
                  onChange={() => undefined}
                  label={t("brand.locations.activeLabel")}
                />
              </span>
            </AdminTooltip>
          ) : (
            <AdminSwitch
              checked={active}
              onChange={(isActive) => onChange({ isActive })}
              label={t("brand.locations.activeLabel")}
            />
          )}
          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={t("brand.locations.remove")}
              className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7 hover:text-rose-600")}
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            type="button"
            aria-expanded={expanded}
            onClick={onToggleExpand}
            className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
          >
            <ChevronDown
              size={15}
              className={cn("text-[#71717A] transition-transform", expanded && "rotate-180")}
              aria-hidden
            />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminTextField
              clearable
              required={lang === "vi"}
              label={t(lang === "vi" ? "brand.locations.nameVi" : "brand.locations.nameEn")}
              value={lang === "vi" ? location.nameVi : location.nameEn}
              onValueChange={(next) => onChange(lang === "vi" ? { nameVi: next } : { nameEn: next })}
              placeholder={t("brand.locations.namePlaceholder")}
              maxLength={120}
              languageSelector={languageSelector}
            />
            <AdminTextField
              label={t("brand.locations.branchHotline")}
              value={location.hotline}
              onValueChange={(hotline) => onChange({ hotline })}
              placeholder={t("brand.locations.branchHotlinePlaceholder")}
              maxLength={40}
            />
          </div>

          {/* Chọn địa chỉ theo từng bước: 1. Tỉnh/Thành → 2. Phường/Xã → 3. Số nhà, tên đường */}
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminField required label={t("brand.locations.province")}>
              <AdminSearchSelect
                value={location.provinceCode}
                onChange={(provinceCode) => {
                  const found = provinces.find((item) => item.code === provinceCode);
                  onChange({
                    provinceCode,
                    provinceName: found?.name ?? "",
                    wardCode: null,
                    wardName: "",
                  });
                }}
                placeholder={t("brand.locations.provincePlaceholder")}
                searchPlaceholder={t("brand.locations.provinceSearch")}
                emptyText={t("brand.locations.noMatch")}
                options={provinces.map((province) => ({
                  value: province.code,
                  label: province.name,
                  sublabel: province.fullName !== province.name ? province.fullName : undefined,
                  keywords: `${province.name} ${province.fullName} ${province.code}`,
                }))}
                className="h-10 w-full"
              />
            </AdminField>

            <AdminField label={t("brand.locations.ward")}>
              <AdminSearchSelect
                value={location.wardCode ? String(location.wardCode) : ""}
                clearable
                loading={wardsQuery.isLoading}
                disabled={!selectedProvince || wardsQuery.isLoading}
                onChange={(rawCode) => {
                  if (!rawCode) {
                    onChange({ wardCode: null, wardName: "" });
                    return;
                  }
                  const wardCode = Number(rawCode);
                  const found = wards.find((item) => item.code === wardCode);
                  onChange({ wardCode, wardName: found?.name ?? "" });
                }}
                placeholder={
                  wardsQuery.isLoading
                    ? t("brand.locations.wardLoading")
                    : !selectedProvince
                      ? t("brand.locations.wardSelectProvinceFirst")
                      : t("brand.locations.wardPlaceholder")
                }
                searchPlaceholder={t("brand.locations.wardSearch")}
                emptyText={t("brand.locations.noMatch")}
                options={wards.map((ward) => ({
                  value: String(ward.code),
                  label: ward.name,
                  keywords: `${ward.name} ${ward.divisionType}`,
                }))}
                className="h-10 w-full"
              />
            </AdminField>
          </div>

          <AdminTextField
            clearable
            label={t(lang === "vi" ? "brand.locations.streetVi" : "brand.locations.streetEn")}
            value={lang === "vi" ? location.streetVi : location.streetEn}
            onValueChange={(next) => onChange(lang === "vi" ? { streetVi: next } : { streetEn: next })}
            placeholder={t("brand.locations.streetPlaceholder")}
            maxLength={200}
            languageSelector={languageSelector}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <AdminTextField
              clearable
              label={t(lang === "vi" ? "brand.workingHoursVi" : "brand.workingHoursEn")}
              value={lang === "vi" ? location.workingHoursVi : location.workingHoursEn}
              onValueChange={(next) =>
                onChange(lang === "vi" ? { workingHoursVi: next } : { workingHoursEn: next })
              }
              placeholder={t("brand.placeholder.workingHours")}
              maxLength={120}
              languageSelector={languageSelector}
            />
            <AdminTextField
              label={t("brand.googleMapsUrl")}
              hint={t("brand.googleMapsHint")}
              value={location.googleMapsUrl}
              onValueChange={(googleMapsUrl) => onChange({ googleMapsUrl })}
              placeholder="https://maps.google.com/..."
              maxLength={500}
            />
          </div>
        </div>
      )}
    </li>
  );
}

/** Dialog Cấu hình địa chỉ & liên hệ (hỗ trợ nhiều cơ sở, chọn địa giới 2 cấp theo API) */
export function ContactShowroomDialog({
  open,
  onOpenChange,
  value,
  provinces,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteBrandSettings;
  provinces: SiteProvinceOption[];
  onChange: (patch: Partial<SiteBrandSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [expandedId, setExpandedId] = useState<string | null>(() => value.locations[0]?.id ?? null);

  const locations = value.locations;
  const missingEn = locations.some((item) => !item.nameEn.trim() || !item.streetEn.trim());
  const languageSelector = {
    value: lang,
    languages: ADMIN_CONTENT_LANGS,
    label: t("langLabel"),
    onChange: setLang,
    missing: missingEn ? { languages: ["en"] as const, label: t("missingEn") } : undefined,
  };

  /** Đồng bộ danh sách cơ sở cùng các trường tóm tắt của cơ sở chính */
  const commitLocations = (nextLocations: StoreLocation[]) => {
    const primary = nextLocations.find((item) => item.isPrimary) ?? nextLocations[0];
    onChange({
      locations: nextLocations,
      ...(primary
        ? {
            addressVi: formatLocationAddress(primary, "vi"),
            addressEn: formatLocationAddress(primary, "en"),
            workingHoursVi: primary.workingHoursVi,
            workingHoursEn: primary.workingHoursEn,
            googleMapsUrl: primary.googleMapsUrl,
          }
        : {}),
    });
  };

  const addLocation = () => {
    const id = `loc-${Math.random().toString(36).slice(2, 8)}`;
    const next: StoreLocation = {
      id,
      nameVi: "",
      nameEn: "",
      isPrimary: locations.length === 0,
      isActive: true,
      provinceCode: "",
      provinceName: "",
      wardCode: null,
      wardName: "",
      streetVi: "",
      streetEn: "",
      hotline: "",
      workingHoursVi: value.workingHoursVi,
      workingHoursEn: value.workingHoursEn,
      googleMapsUrl: "",
    };
    commitLocations([...locations, next]);
    setExpandedId(id);
  };

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("brand.contactTitle")}
      description={t("brand.contactDescription")}
      size="2xl"
      footer={
        <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
          {t("options.done")}
        </button>
      }
    >
      <div className="space-y-5">
        {/* Thông tin liên hệ chung của toàn hệ thống */}
        <div className="grid gap-3 sm:grid-cols-3">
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
          <AdminTextField
            label={t("brand.taxCode")}
            hint={t("brand.taxCodeHint")}
            value={value.taxCode}
            onValueChange={(taxCode) => onChange({ taxCode })}
            placeholder={t("brand.placeholder.taxCode")}
            maxLength={40}
          />
        </div>

        {/* Danh sách cơ sở / cửa hàng */}
        <div className="space-y-3 border-t border-dashed border-[#E4E4E7] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-body font-semibold text-[#09090B]">{t("brand.locations.title")}</h3>
              <p className="mt-0.5 text-xs text-[#71717A]">{t("brand.locations.description")}</p>
            </div>
            <button type="button" onClick={addLocation} className={ADMIN_SECONDARY_BUTTON_CLASS}>
              <Plus size={15} aria-hidden /> {t("brand.locations.add")}
            </button>
          </div>

          <ul className="space-y-2.5">
            {locations.map((location) => (
              <LocationEditorCard
                key={location.id}
                location={location}
                provinces={provinces}
                lang={lang}
                languageSelector={languageSelector}
                expanded={expandedId === location.id}
                canDelete={locations.length > 1}
                onToggleExpand={() => setExpandedId(expandedId === location.id ? null : location.id)}
                onSetPrimary={() =>
                  commitLocations(
                    locations.map((item) => ({
                      ...item,
                      isPrimary: item.id === location.id,
                      isActive: item.id === location.id ? true : item.isActive,
                    }))
                  )
                }
                onDelete={() => {
                  const remaining = locations.filter((item) => item.id !== location.id);
                  if (remaining.length > 0 && !remaining.some((item) => item.isPrimary)) {
                    remaining[0] = { ...remaining[0]!, isPrimary: true, isActive: true };
                  }
                  commitLocations(remaining);
                  if (expandedId === location.id) setExpandedId(remaining[0]?.id ?? null);
                }}
                onChange={(patch) =>
                  commitLocations(
                    locations.map((item) => (item.id === location.id ? { ...item, ...patch } : item))
                  )
                }
              />
            ))}
          </ul>
        </div>
      </div>
    </AdminDialog>
  );
}

/** Dialog SEO mặc định (meta title, meta description, OG image) */
export function SeoDefaultDialog({
  open,
  onOpenChange,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: SiteSeoOpsSettings;
  onChange: (patch: Partial<SiteSeoOpsSettings>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const notify = useNotify();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [lang, setLang] = useState<AdminContentLang>("vi");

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
    <AdminDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && uploading) return;
        onOpenChange(next);
      }}
      title={t("seo.title")}
      description={t("seo.description")}
      size="xl"
      footer={
        <button
          type="button"
          disabled={uploading}
          onClick={() => onOpenChange(false)}
          className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
        >
          {t("options.done")}
        </button>
      }
    >
      <div className="space-y-4">
        <AdminTextField
          clearable
          label={t(lang === "vi" ? "seo.metaTitleVi" : "seo.metaTitleEn")}
          value={lang === "vi" ? value.metaTitleVi : value.metaTitleEn}
          onValueChange={(next) => onChange(lang === "vi" ? { metaTitleVi: next } : { metaTitleEn: next })}
          placeholder={t("seo.placeholder.metaTitle")}
          maxLength={120}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("langLabel"),
            onChange: setLang,
            missing: missingEn ? { languages: ["en"], label: t("missingEn") } : undefined,
          }}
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
                {uploading ? (
                  <Loader2 size={18} className="animate-spin" aria-hidden />
                ) : (
                  <ImagePlus size={18} aria-hidden />
                )}
                <span>{uploading ? t("brand.uploading") : t("seo.uploadOg")}</span>
              </button>
            )}
          </div>
          <p className="text-xs text-[#71717A]">{t("seo.ogImageHint")}</p>
        </div>
      </div>
    </AdminDialog>
  );
}

const formatIsoVi = (day: string) => (day ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : "");

/** Dialog cấu hình sự kiện lễ hội đi kèm Mùa Xuân (Tết) hoặc Mùa Đông (Giáng sinh) */
export function SeasonalEventDialog({
  open,
  onOpenChange,
  kind,
  value,
  seasonStart,
  seasonEnd,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: "tet" | "christmas";
  value: SeasonalEventConfig;
  seasonStart: string;
  seasonEnd: string;
  onChange: (patch: Partial<SeasonalEventConfig>) => void;
}) {
  const t = useTranslations("AdminPage.siteSettings");
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const missingEn = !value.badgeEn.trim() || !value.bannerEn.trim();

  const outOfSeasonRange =
    (Boolean(seasonStart && value.startDate) && value.startDate < seasonStart) ||
    (Boolean(seasonEnd && value.endDate) && value.endDate > seasonEnd) ||
    (Boolean(seasonStart && value.endDate) && value.endDate < seasonStart) ||
    (Boolean(seasonEnd && value.startDate) && value.startDate > seasonEnd);
  const scheduleInvalid = Boolean(value.startDate && value.endDate) && value.startDate > value.endDate;

  const dateRangeError = scheduleInvalid
    ? t("theme.scheduleError")
    : outOfSeasonRange
      ? t(`events.${kind}.outOfSeasonRange`)
      : undefined;

  const dateRangeHint =
    seasonStart && seasonEnd
      ? t(`events.${kind}.rangeHintBounded`, {
          start: formatIsoVi(seasonStart),
          end: formatIsoVi(seasonEnd),
        })
      : t(`events.${kind}.rangeHintDefault`);

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(`events.${kind}.title`)}
      description={t(`events.${kind}.description`)}
      size="lg"
      footer={
        <>
          <label className="mr-auto flex cursor-pointer items-center gap-2.5">
            <AdminSwitch
              checked={value.enabled}
              onChange={(enabled) => onChange({ enabled })}
              label={t(`events.${kind}.enable`)}
            />
            <span className="text-sm font-medium text-[#09090B]">{t(`events.${kind}.enable`)}</span>
          </label>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {t("options.done")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <AdminTextField
          clearable
          label={t(lang === "vi" ? "events.badgeVi" : "events.badgeEn")}
          value={lang === "vi" ? value.badgeVi : value.badgeEn}
          onValueChange={(next) => onChange(lang === "vi" ? { badgeVi: next } : { badgeEn: next })}
          placeholder={t(`events.${kind}.placeholderBadge`)}
          maxLength={60}
          languageSelector={{
            value: lang,
            languages: ADMIN_CONTENT_LANGS,
            label: t("langLabel"),
            onChange: setLang,
            missing: missingEn ? { languages: ["en"], label: t("missingEn") } : undefined,
          }}
        />

        <AdminTextField
          clearable
          label={t(lang === "vi" ? "events.bannerVi" : "events.bannerEn")}
          value={lang === "vi" ? value.bannerVi : value.bannerEn}
          onValueChange={(next) => onChange(lang === "vi" ? { bannerVi: next } : { bannerEn: next })}
          placeholder={t(`events.${kind}.placeholderBanner`)}
          maxLength={240}
        />

        <AdminField label={t("events.dateRange")} hint={dateRangeHint} error={dateRangeError}>
          <AdminDateRangePicker
            start={value.startDate}
            end={value.endDate}
            min={seasonStart || undefined}
            max={seasonEnd || undefined}
            invalid={Boolean(dateRangeError)}
            placeholder={t("events.dateRangePlaceholder")}
            onChange={({ start, end }) => onChange({ startDate: start, endDate: end })}
          />
        </AdminField>
      </div>
    </AdminDialog>
  );
}

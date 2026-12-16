"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Bike,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  MapPin,
  Package,
  Plus,
  Search,
  Store,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type Locale } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminCheckbox,
  AdminDatePicker,
  AdminField,
  AdminMultiSelect,
  AdminStatusText,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
} from "@/features/admin/core/ui";
import { getProvinceWardsAction, testShippingPartnerAction } from "../../actions/settings.actions";
import {
  type CountryOption,
  type InternationalShippingZone,
  type PartnerTokenUpdates,
  type Province,
  type ShippingPartnerCode,
  type ShippingPartnerConfig,
  type ShippingPaymentSettings,
  type ShopDeliveryBranchRule,
  type StoreLocationSummary,
} from "../../types/shippingPayment.types";
import { isPartnerConfigured } from "../../utils/shippingRules";
import { AdminSearchSelect, SettingsSection, SwitchRow, formatDigits, parseDigits } from "../shared/SettingsParts";

type Update = (change: (settings: ShippingPaymentSettings) => ShippingPaymentSettings) => void;

const PARTNER_META: Record<
  ShippingPartnerCode,
  { portalUrl: string; needsShopId: boolean; supportsSandbox: boolean }
> = {
  GHN: { portalUrl: "https://khachhang.ghn.vn", needsShopId: true, supportsSandbox: true },
  GHTK: { portalUrl: "https://khachhang.giaohangtietkiem.vn", needsShopId: false, supportsSandbox: true },
  VIETTEL_POST: { portalUrl: "https://partner.viettelpost.vn", needsShopId: true, supportsSandbox: false },
};

const foldSearchText = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

/** Một cơ sở trong mục Tiệm tự giao — có công tắc bật/tắt, tỉnh (tự đồng bộ từ Thiết lập chung), phí, ngày giao và phường/xã */
function ShopDeliveryBranchItem({
  branch,
  location,
  provinces,
  locale,
  expanded,
  parentDisabled,
  onToggleExpand,
  onChange,
}: {
  branch: ShopDeliveryBranchRule;
  location: StoreLocationSummary | null;
  provinces: Province[];
  locale: Locale;
  expanded: boolean;
  parentDisabled: boolean;
  onToggleExpand: () => void;
  onChange: (patch: Partial<ShopDeliveryBranchRule>) => void;
}) {
  const t = useTranslations("AdminPage.shippingPayment");
  const [wardSearch, setWardSearch] = useState("");
  const province = provinces.find((item) => item.code === branch.provinceCode) ?? null;

  const wardsQuery = useQuery({
    queryKey: ["admin-shop-delivery-wards", province?.apiCode ?? 0],
    enabled: !parentDisabled && expanded && branch.enabled && Boolean(province?.apiCode),
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      if (!province) return [];
      const res = await getProvinceWardsAction({ apiCode: province.apiCode });
      return res.success ? res.data : [];
    },
  });

  const wards = useMemo(() => wardsQuery.data ?? [], [wardsQuery.data]);
  const filteredWards = useMemo(() => {
    const q = foldSearchText(wardSearch);
    if (!q) return wards;
    return wards.filter((ward) => foldSearchText(`${ward.name} ${ward.divisionType}`).includes(q));
  }, [wards, wardSearch]);

  const toggleWard = (wardCode: number, checked: boolean) => {
    const next = checked
      ? [...new Set([...branch.wardCodes, wardCode])]
      : branch.wardCodes.filter((code) => code !== wardCode);
    onChange({ wardCodes: next });
  };

  const branchName = location
    ? (locale === "en" ? location.nameEn || location.nameVi : location.nameVi || location.nameEn).trim() ||
      location.addressVi ||
      branch.locationId
    : branch.locationId;
  const branchAddress = location
    ? (locale === "en" ? location.addressEn || location.addressVi : location.addressVi || location.addressEn).trim()
    : "";
  const etaInvalid = branch.enabled && branch.etaMinDays > branch.etaMaxDays;
  const effectiveDisabled = parentDisabled || !branch.enabled;

  return (
    <li
      className={cn(
        "overflow-hidden rounded-xl border transition-colors",
        branch.enabled ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-white/80"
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
              branch.enabled
                ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
            )}
          >
            <MapPin size={14} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className={cn("text-sm font-medium", branch.enabled ? "text-[#09090B]" : "text-[#52525B]")}>
                {branchName}
              </span>
              {location?.isPrimary && (
                <span className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#18181B]">
                  {t("shipping.pickup.primaryBadge")}
                </span>
              )}
              {province && (
                <span className="text-xs text-[#71717A]">
                  · {province.name}
                  {branch.wardCodes.length > 0 && ` (${t("shipping.shopDelivery.wardsCount", { count: branch.wardCodes.length })})`}
                </span>
              )}
            </span>
            {branchAddress && <span className="mt-0.5 block truncate text-xs text-[#71717A]">{branchAddress}</span>}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <AdminSwitch
            checked={branch.enabled}
            disabled={parentDisabled}
            onChange={(enabled) => {
              onChange({ enabled });
              if (enabled && !expanded) onToggleExpand();
            }}
            label={branchName}
          />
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
        <div className="border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-4">
          <fieldset
            disabled={effectiveDisabled}
            className={cn("space-y-4 transition-opacity", effectiveDisabled && "opacity-50")}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <AdminField
                required
                label={t("shipping.shopDelivery.province")}
                hint={t("shipping.shopDelivery.provinceHint")}
              >
                <AdminSearchSelect
                  value={branch.provinceCode}
                  onChange={(provinceCode) => {
                    onChange({ provinceCode, wardCodes: [] });
                    setWardSearch("");
                  }}
                  placeholder={t("sim.provincePlaceholder")}
                  searchPlaceholder={t("sim.provinceSearch")}
                  emptyText={t("sim.noMatch")}
                  options={provinces.map((item) => ({
                    value: item.code,
                    label: item.name,
                    sublabel: item.fullName !== item.name ? item.fullName : undefined,
                    keywords: `${item.name} ${item.fullName} ${item.code}`,
                  }))}
                  className="h-10 w-full"
                />
              </AdminField>

              <AdminTextField
                label={t("shipping.shopDelivery.fee")}
                mask="currency"
                suffix="₫"
                inputMode="numeric"
                value={formatDigits(branch.fee)}
                onValueChange={(next) => onChange({ fee: parseDigits(next) ?? 0 })}
                inputClassName="font-mono tabular-nums"
              />

              <AdminTextField
                label={t("shipping.shopDelivery.extraFee")}
                mask="currency"
                suffix="₫"
                inputMode="numeric"
                value={formatDigits(branch.extraItemFee)}
                onValueChange={(next) => onChange({ extraItemFee: parseDigits(next) ?? 0 })}
                inputClassName="font-mono tabular-nums"
              />

              <AdminField
                label={t("shipping.shopDelivery.eta")}
                error={etaInvalid ? t("issue.SHOP_DELIVERY_ETA_INVALID") : undefined}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                  <AdminTextField
                    aria-label={t("shipping.etaMin")}
                    inputMode="numeric"
                    value={String(branch.etaMinDays)}
                    onValueChange={(next) =>
                      onChange({ etaMinDays: Math.min(30, Number(next.replace(/\D/g, "") || 0)) })
                    }
                    suffix={<span className="text-xs text-[#A1A1AA]">{t("zones.days")}</span>}
                    inputClassName="font-mono tabular-nums"
                  />
                  <span className="text-[#71717A]" aria-hidden>
                    –
                  </span>
                  <AdminTextField
                    aria-label={t("shipping.etaMax")}
                    inputMode="numeric"
                    value={String(branch.etaMaxDays)}
                    onValueChange={(next) =>
                      onChange({ etaMaxDays: Math.min(30, Number(next.replace(/\D/g, "") || 0)) })
                    }
                    suffix={<span className="text-xs text-[#A1A1AA]">{t("zones.days")}</span>}
                    inputClassName="font-mono tabular-nums"
                  />
                </div>
              </AdminField>
            </div>

            {province && (
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-[#09090B]">
                    <MapPin size={14} className="text-[#52525B]" aria-hidden />
                    <span>{t("shipping.shopDelivery.wardsTitle", { province: province.name })}</span>
                  </div>
                  {branch.wardCodes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChange({ wardCodes: [] })}
                      className="cursor-pointer text-xs text-[#71717A] underline hover:text-[#09090B]"
                    >
                      {t("shipping.shopDelivery.clearWards", { count: branch.wardCodes.length })}
                    </button>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#71717A]">{t("shipping.shopDelivery.wardsHint")}</p>

                <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA]/60 px-2.5 py-1.5">
                  <Search size={14} className="shrink-0 text-[#71717A]" aria-hidden />
                  <input
                    type="text"
                    value={wardSearch}
                    onChange={(event) => setWardSearch(event.target.value)}
                    placeholder={t("sim.wardSearch")}
                    className="w-full min-w-0 bg-transparent text-sm text-[#09090B] outline-none placeholder:text-xs placeholder:text-[#A1A1AA]"
                  />
                  {wardSearch && (
                    <button
                      type="button"
                      onClick={() => setWardSearch("")}
                      className="cursor-pointer text-[#71717A] hover:text-[#09090B]"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="mt-2.5 max-h-40 overflow-y-auto rounded-lg border border-[#E4E4E7] bg-white p-2">
                  {wardsQuery.isLoading ? (
                    <p className="flex items-center justify-center gap-2 py-4 text-xs text-[#71717A]">
                      <Loader2 size={14} className="animate-spin" aria-hidden />
                      {t("sim.wardLoading")}
                    </p>
                  ) : filteredWards.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#71717A]">{t("sim.noMatch")}</p>
                  ) : (
                    <div className="grid gap-1.5 sm:grid-cols-2 @2xl:grid-cols-3">
                      {filteredWards.map((ward) => {
                        const checked = branch.wardCodes.includes(ward.code);
                        return (
                          <label
                            key={ward.code}
                            className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs text-[#3F3F46] hover:bg-[#F4F4F5]"
                          >
                            <AdminCheckbox
                              checked={checked}
                              onChange={(next) => toggleWard(ward.code, next)}
                              label={ward.name}
                            />
                            <span className="truncate">{ward.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#52525B]">{t("shipping.freeShipEligible")}</span>
              <AdminSwitch
                checked={branch.freeShipEligible}
                onChange={(freeShipEligible) => onChange({ freeShipEligible })}
                label={t("shipping.freeShipEligible")}
              />
            </div>

            <AdminTextField
              label={t("shipping.shopDelivery.note")}
              placeholder={t("shipping.shopDelivery.notePlaceholder")}
              value={branch.note}
              onValueChange={(note) => onChange({ note })}
              maxLength={200}
            />
          </fieldset>
        </div>
      )}
    </li>
  );
}

const WORLD_REGIONS = ["ALL", "Asia", "Europe", "Americas", "Oceania", "Africa"] as const;

/** Một khu vực giao hàng quốc tế có thể thêm / sửa / xóa và chọn nhiều quốc gia (trừ VN) */
function InternationalZoneItem({
  zone,
  allZones,
  countries,
  expanded,
  disabled,
  onToggleExpand,
  onChange,
  onToggleCountry,
  onDelete,
}: {
  zone: InternationalShippingZone;
  allZones: InternationalShippingZone[];
  countries: CountryOption[];
  expanded: boolean;
  disabled: boolean;
  onToggleExpand: () => void;
  onChange: (patch: Partial<InternationalShippingZone>) => void;
  onToggleCountry: (iso2: string, checked: boolean) => void;
  onDelete: () => void;
}) {
  const t = useTranslations("AdminPage.shippingPayment");
  const [regionFilter, setRegionFilter] = useState<(typeof WORLD_REGIONS)[number]>("ALL");
  const [countrySearch, setCountrySearch] = useState("");

  const intlCountries = useMemo(() => countries.filter((item) => item.iso2 !== "VN"), [countries]);
  const countryMap = useMemo(() => new Map(intlCountries.map((item) => [item.iso2, item.name])), [intlCountries]);

  const ownerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const other of allZones) {
      if (other.id === zone.id) continue;
      for (const code of other.countryCodes) map.set(code, other.name || other.id);
    }
    return map;
  }, [allZones, zone.id]);

  const filteredCountries = useMemo(() => {
    const q = foldSearchText(countrySearch);
    return intlCountries.filter((item) => {
      if (regionFilter !== "ALL" && item.region !== regionFilter) return false;
      if (!q) return true;
      return foldSearchText(`${item.name} ${item.iso2}`).includes(q);
    });
  }, [intlCountries, regionFilter, countrySearch]);

  const etaInvalid = zone.etaMinDays > zone.etaMaxDays;
  const previewNames = zone.countryCodes
    .slice(0, 4)
    .map((code) => countryMap.get(code) ?? code)
    .join(", ");

  return (
    <li className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
      <div className="flex items-center gap-2 px-3.5 py-3">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]">
            <Globe size={14} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-[#09090B]">
                {zone.name.trim() || t("shipping.intl.unnamed")}
              </span>
              <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-2xs text-[#52525B]">
                {t("zones.etaRange", { min: zone.etaMinDays, max: zone.etaMaxDays })}
              </span>
            </span>
            <span className="mt-0.5 block truncate text-xs text-[#71717A]">
              {zone.countryCodes.length === 0
                ? t("shipping.intl.noCountries")
                : zone.countryCodes.length <= 4
                  ? previewNames
                  : t("shipping.intl.countriesSummary", {
                      count: zone.countryCodes.length,
                      names: previewNames,
                    })}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={onDelete}
            aria-label={t("shipping.intl.deleteZone")}
            className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7 hover:text-rose-600")}
          >
            <Trash2 size={14} />
          </button>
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
              required
              label={t("shipping.intl.zoneName")}
              placeholder={t("shipping.intl.zoneNamePlaceholder")}
              value={zone.name}
              onValueChange={(name) => onChange({ name })}
              maxLength={80}
            />
            <AdminTextField
              required
              label={t("zones.field.carrier")}
              placeholder={t("shipping.intl.carrierPlaceholder")}
              value={zone.carrierName}
              onValueChange={(carrierName) => onChange({ carrierName })}
              maxLength={60}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <AdminTextField
              label={t("zones.field.baseFee")}
              mask="currency"
              suffix="₫"
              inputMode="numeric"
              value={formatDigits(zone.baseFee)}
              onValueChange={(next) => onChange({ baseFee: parseDigits(next) ?? 0 })}
              inputClassName="font-mono tabular-nums"
            />
            <AdminTextField
              label={t("zones.field.extraFee")}
              mask="currency"
              suffix="₫"
              inputMode="numeric"
              value={formatDigits(zone.extraItemFee)}
              onValueChange={(next) => onChange({ extraItemFee: parseDigits(next) ?? 0 })}
              inputClassName="font-mono tabular-nums"
            />
            <AdminField
              label={t("shipping.shopDelivery.eta")}
              error={etaInvalid ? t("issue.FALLBACK_ETA_INVALID") : undefined}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
                <AdminTextField
                  aria-label={t("shipping.etaMin")}
                  inputMode="numeric"
                  value={String(zone.etaMinDays)}
                  onValueChange={(next) =>
                    onChange({ etaMinDays: Math.min(90, Number(next.replace(/\D/g, "") || 0)) })
                  }
                  inputClassName="font-mono tabular-nums"
                />
                <span className="text-[#71717A]" aria-hidden>
                  –
                </span>
                <AdminTextField
                  aria-label={t("shipping.etaMax")}
                  inputMode="numeric"
                  value={String(zone.etaMaxDays)}
                  onValueChange={(next) =>
                    onChange({ etaMaxDays: Math.min(90, Number(next.replace(/\D/g, "") || 0)) })
                  }
                  inputClassName="font-mono tabular-nums"
                />
              </div>
            </AdminField>
          </div>

          {/* Chọn quốc gia áp dụng (từ @countrystatecity/countries) */}
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-[#09090B]">
                {t("shipping.intl.countriesLabel")} ({zone.countryCodes.length})
              </p>
              {zone.countryCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange({ countryCodes: [] })}
                  className="cursor-pointer text-xs text-[#71717A] underline hover:text-[#09090B]"
                >
                  {t("shipping.intl.clearCountries")}
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {WORLD_REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => setRegionFilter(region)}
                  className={cn(
                    "cursor-pointer rounded-md border px-2 py-0.5 text-2xs transition-colors",
                    regionFilter === region
                      ? "border-[#18181B] bg-[#18181B] font-medium text-white"
                      : "border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B] hover:border-[#A1A1AA]"
                  )}
                >
                  {t(`shipping.intl.region.${region}`)}
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA]/60 px-2.5 py-1.5">
              <Search size={14} className="shrink-0 text-[#71717A]" aria-hidden />
              <input
                type="text"
                value={countrySearch}
                onChange={(event) => setCountrySearch(event.target.value)}
                placeholder={t("sim.countrySearch")}
                className="w-full min-w-0 bg-transparent text-sm text-[#09090B] outline-none placeholder:text-xs placeholder:text-[#A1A1AA]"
              />
              {countrySearch && (
                <button
                  type="button"
                  onClick={() => setCountrySearch("")}
                  className="cursor-pointer text-[#71717A] hover:text-[#09090B]"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="mt-2.5 max-h-44 overflow-y-auto rounded-lg border border-[#E4E4E7] bg-white p-2">
              {filteredCountries.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#71717A]">{t("sim.noMatch")}</p>
              ) : (
                <div className="grid gap-1 sm:grid-cols-2 @2xl:grid-cols-3">
                  {filteredCountries.map((country) => {
                    const checked = zone.countryCodes.includes(country.iso2);
                    const otherOwner = ownerMap.get(country.iso2);
                    return (
                      <label
                        key={country.iso2}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs text-[#3F3F46] hover:bg-[#F4F4F5]"
                      >
                        <AdminCheckbox
                          checked={checked}
                          onChange={(next) => onToggleCountry(country.iso2, next)}
                          label={country.name}
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {country.name}
                          {otherOwner && (
                            <span className="ml-1 text-2xs text-[#A1A1AA]">({otherOwner})</span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[#52525B]">{t("shipping.freeShipEligible")}</span>
            <AdminSwitch
              checked={zone.freeShipEligible}
              onChange={(freeShipEligible) => onChange({ freeShipEligible })}
              label={t("shipping.freeShipEligible")}
            />
          </div>
        </div>
      )}
    </li>
  );
}

type ShippingMethodCard = "pickup" | "shopDelivery" | "partners" | "international";

/** Tab Vận chuyển: 4 thẻ phương thức giao hàng đóng/mở (Nhận tại tiệm · Tiệm tự giao · Đối tác bên thứ 3 · Quốc tế) + Nâng cao */
export function ShippingTab({
  settings,
  storeLocations,
  provinces,
  countries,
  tokenDraft,
  onTokenChange,
  update,
  section,
}: {
  section: "carriers" | "pause" | "advanced";
  settings: ShippingPaymentSettings;
  storeLocations: StoreLocationSummary[];
  provinces: Province[];
  countries: CountryOption[];
  tokenDraft: PartnerTokenUpdates;
  onTokenChange: (code: ShippingPartnerCode, value: string | null | undefined) => void;
  update: Update;
}) {
  const t = useTranslations("AdminPage.shippingPayment");
  const locale = useLocale() as Locale;
  const notify = useNotify();

  const [expandedCard, setExpandedCard] = useState<ShippingMethodCard | null>(null);
  const [expandedBranchId, setExpandedBranchId] = useState<string | null>(() => settings.shopDelivery.branches[0]?.locationId ?? null);
  const [expandedPartner, setExpandedPartner] = useState<ShippingPartnerCode | null>(null);
  const [expandedIntlZoneId, setExpandedIntlZoneId] = useState<string | null>(null);
  const [revealedTokens, setRevealedTokens] = useState<Partial<Record<ShippingPartnerCode, boolean>>>({});

  const { pickup, shopDelivery, partners, fallbackShipping, freeShipping, deliveryPause } = settings;

  const setPickup = (patch: Partial<typeof pickup>) => update((s) => ({ ...s, pickup: { ...s.pickup, ...patch } }));
  const setShopDelivery = (patch: Partial<typeof shopDelivery>) =>
    update((s) => ({ ...s, shopDelivery: { ...s.shopDelivery, ...patch } }));
  const setShopDeliveryBranch = (locationId: string, patch: Partial<ShopDeliveryBranchRule>) =>
    update((s) => ({
      ...s,
      shopDelivery: {
        ...s.shopDelivery,
        branches: s.shopDelivery.branches.map((item) => (item.locationId === locationId ? { ...item, ...patch } : item)),
      },
    }));
  const setPartner = (code: ShippingPartnerCode, patch: Partial<ShippingPartnerConfig>) =>
    update((s) => ({
      ...s,
      partners: s.partners.map((item) => (item.code === code ? { ...item, ...patch } : item)),
    }));
  const setFallback = (patch: Partial<typeof fallbackShipping>) =>
    update((s) => ({ ...s, fallbackShipping: { ...s.fallbackShipping, ...patch } }));
  const updateIntlZone = (id: string, patch: Partial<InternationalShippingZone>) =>
    update((s) => ({
      ...s,
      internationalZones: s.internationalZones.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  const toggleIntlZoneCountry = (zoneId: string, iso2: string, checked: boolean) =>
    update((s) => ({
      ...s,
      internationalZones: s.internationalZones.map((item) => {
        if (item.id === zoneId) {
          const nextCodes = checked
            ? [...new Set([...item.countryCodes, iso2])]
            : item.countryCodes.filter((code) => code !== iso2);
          return { ...item, countryCodes: nextCodes };
        }
        // Mỗi quốc gia chỉ thuộc 1 khu vực: tự gỡ khỏi khu vực cũ khi chuyển sang khu vực mới
        return checked ? { ...item, countryCodes: item.countryCodes.filter((code) => code !== iso2) } : item;
      }),
    }));
  const addIntlZone = () => {
    const id = `iz-${Math.random().toString(36).slice(2, 8)}`;
    const nextZone: InternationalShippingZone = {
      id,
      name: "",
      countryCodes: [],
      baseFee: 500_000,
      extraItemFee: 150_000,
      etaMinDays: 5,
      etaMaxDays: 10,
      carrierName: "DHL Express",
      freeShipEligible: false,
    };
    update((s) => ({ ...s, internationalZones: [...s.internationalZones, nextZone] }));
    setExpandedIntlZoneId(id);
  };
  const deleteIntlZone = (zoneId: string) => {
    update((s) => ({ ...s, internationalZones: s.internationalZones.filter((item) => item.id !== zoneId) }));
    if (expandedIntlZoneId === zoneId) setExpandedIntlZoneId(null);
  };
  const setFree = (change: Partial<typeof freeShipping>) =>
    update((s) => ({ ...s, freeShipping: { ...s.freeShipping, ...change } }));
  const setDeliveryPause = (next: ShippingPaymentSettings["deliveryPause"]) =>
    update((s) => ({ ...s, deliveryPause: next }));

  const testPartner = useMutation({
    mutationFn: (partner: ShippingPartnerConfig) => {
      const pendingToken = tokenDraft[partner.code];
      return testShippingPartnerAction({
        code: partner.code,
        token: typeof pendingToken === "string" ? pendingToken : undefined,
        shopId: partner.shopId || undefined,
        sandbox: partner.sandbox,
      });
    },
    onSuccess: (res, partner) => {
      if (!res.success) return notify.error(res.error, "PARTNER_TEST_FAILED");
      if (res.data.shopName || res.data.shopId) {
        setPartner(partner.code, {
          shopName: partner.shopName || res.data.shopName || "",
          shopId: partner.shopId || res.data.shopId || "",
        });
      }
      notify.success(t("partners.testSuccess", { partner: t(`partners.name.${partner.code}`) }));
    },
    onError: () => notify.error("PARTNER_TEST_FAILED"),
  });

  const pickupOptions = useMemo(
    () =>
      storeLocations.map((loc) => {
        const name = (locale === "en" ? loc.nameEn || loc.nameVi : loc.nameVi || loc.nameEn).trim();
        const address = (locale === "en" ? loc.addressEn || loc.addressVi : loc.addressVi || loc.addressEn).trim();
        const label = [name, address].filter(Boolean).join(" — ") || loc.id;
        return {
          value: loc.id,
          label,
          description: loc.isPrimary ? t("shipping.pickup.primaryBadge") : undefined,
        };
      }),
    [storeLocations, locale, t]
  );

  const selectedPickupLocations = pickupOptions.filter((opt) => pickup.locationIds.includes(opt.value));
  const pickupSummaryText =
    selectedPickupLocations.length > 0
      ? selectedPickupLocations.length === 1
        ? selectedPickupLocations[0]!.label
        : t("shipping.pickup.locationsSummary", { count: selectedPickupLocations.length })
      : pickupOptions[0]?.label || t("shipping.pickup.description");

  const fallbackEtaInvalid = fallbackShipping.etaMinDays > fallbackShipping.etaMaxDays;
  const connectedPartnersCount = partners.filter((partner) => partner.enabled && isPartnerConfigured(partner)).length;
  const enabledBranches = shopDelivery.branches.filter((branch) => branch.enabled);
  const shopDeliverySummary =
    shopDelivery.branches.length > 0
      ? t("shipping.shopDelivery.branchesSummary", {
          active: enabledBranches.length,
          total: shopDelivery.branches.length,
        })
      : t("shipping.shopDelivery.description");
  const toggleCard = (card: ShippingMethodCard) => setExpandedCard((cur) => (cur === card ? null : card));

  return (
    <div className="space-y-6">
      {section === "carriers" && (
        <ol className="space-y-2.5">
          {/* 1. Nhận tại tiệm */}
          <li
            className={cn(
              "overflow-hidden rounded-xl border transition-colors",
              pickup.enabled ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-[#FAFAFA]/70"
            )}
          >
            <div className="flex items-center gap-2 px-3.5 py-3">
              <button
                type="button"
                onClick={() => toggleCard("pickup")}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full border",
                    pickup.enabled
                      ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                      : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
                  )}
                >
                  <Store size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm font-medium", pickup.enabled ? "text-[#09090B]" : "text-[#52525B]")}>
                    {t("shipping.pickup.title")}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#71717A]">
                    {pickupSummaryText}
                  </span>
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-1.5">
                <AdminSwitch
                  checked={pickup.enabled}
                  onChange={(enabled) => {
                    setPickup({ enabled });
                    if (enabled) setExpandedCard("pickup");
                  }}
                  label={t("shipping.pickup.title")}
                />
                <button
                  type="button"
                  aria-expanded={expandedCard === "pickup"}
                  onClick={() => toggleCard("pickup")}
                  className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                >
                  <ChevronDown
                    size={15}
                    className={cn("text-[#71717A] transition-transform", expandedCard === "pickup" && "rotate-180")}
                    aria-hidden
                  />
                </button>
              </div>
            </div>

            {expandedCard === "pickup" && (
              <div className="space-y-3 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-4">
                {/* <p className="text-xs text-[#71717A]">{t("shipping.pickup.description")}</p> */}
                <fieldset
                  disabled={!pickup.enabled}
                  className={cn("grid gap-3 transition-opacity sm:grid-cols-2", !pickup.enabled && "opacity-50")}
                >
                  <AdminField label={t("shipping.pickup.locationsLabel")}>
                    <AdminMultiSelect
                      value={pickup.locationIds}
                      options={pickupOptions}
                      onChange={(locationIds) => setPickup({ locationIds })}
                      disabled={!pickup.enabled || pickupOptions.length === 0}
                      placeholder={
                        pickupOptions.length === 0
                          ? t("shipping.pickup.addressMissing")
                          : t("shipping.pickup.locationsPlaceholder")
                      }
                      selectAllText={t("shipping.pickup.selectAll")}
                      deselectAllText={t("shipping.pickup.deselectAll")}
                      summaryFormatter={(count) => t("shipping.pickup.locationsSummary", { count })}
                    />
                  </AdminField>
                  <AdminTextField
                    label={t("shipping.pickup.note")}
                    placeholder={t("shipping.pickup.notePlaceholder")}
                    value={pickup.note}
                    onValueChange={(note) => setPickup({ note })}
                    maxLength={200}
                  />
                </fieldset>
              </div>
            )}
          </li>

          {/* 2. Tiệm tự giao */}
          <li
            className={cn(
              "overflow-hidden rounded-xl border transition-colors",
              shopDelivery.enabled ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-[#FAFAFA]/70"
            )}
          >
            <div className="flex items-center gap-2 px-3.5 py-3">
              <button
                type="button"
                onClick={() => toggleCard("shopDelivery")}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full border",
                    shopDelivery.enabled
                      ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                      : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
                  )}
                >
                  <Bike size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-sm font-medium",
                      shopDelivery.enabled ? "text-[#09090B]" : "text-[#52525B]"
                    )}
                  >
                    {t("shipping.shopDelivery.title")}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#71717A]">{shopDeliverySummary}</span>
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-1.5">
                <AdminSwitch
                  checked={shopDelivery.enabled}
                  onChange={(enabled) => {
                    setShopDelivery({ enabled });
                    if (enabled) setExpandedCard("shopDelivery");
                  }}
                  label={t("shipping.shopDelivery.title")}
                />
                <button
                  type="button"
                  aria-expanded={expandedCard === "shopDelivery"}
                  onClick={() => toggleCard("shopDelivery")}
                  className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                >
                  <ChevronDown
                    size={15}
                    className={cn("text-[#71717A] transition-transform", expandedCard === "shopDelivery" && "rotate-180")}
                    aria-hidden
                  />
                </button>
              </div>
            </div>

            {expandedCard === "shopDelivery" && (
              <div className="space-y-3 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-4">
                <p className="text-xs text-[#71717A]">{t("shipping.shopDelivery.description")}</p>
                {shopDelivery.branches.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D4D4D8] bg-white px-4 py-4 text-center text-xs text-[#71717A]">
                    {t("shipping.pickup.addressMissing")}
                  </p>
                ) : (
                  <ol className="space-y-2.5">
                    {shopDelivery.branches.map((branch) => {
                      const loc = storeLocations.find((item) => item.id === branch.locationId) ?? null;
                      return (
                        <ShopDeliveryBranchItem
                          key={branch.locationId}
                          branch={branch}
                          location={loc}
                          provinces={provinces}
                          locale={locale}
                          parentDisabled={!shopDelivery.enabled}
                          expanded={
                            shopDelivery.branches.length === 1 || expandedBranchId === branch.locationId
                          }
                          onToggleExpand={() =>
                            setExpandedBranchId((cur) => (cur === branch.locationId ? null : branch.locationId))
                          }
                          onChange={(patch) => setShopDeliveryBranch(branch.locationId, patch)}
                        />
                      );
                    })}
                  </ol>
                )}
              </div>
            )}
          </li>

          {/* 3. Các hãng vận chuyển bên thứ 3 + Cân nặng & Phí dự phòng */}
          <li
            className={cn(
              "overflow-hidden rounded-xl border transition-colors",
              connectedPartnersCount > 0 ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-[#FAFAFA]/70"
            )}
          >
            <div className="flex items-center gap-2 px-3.5 py-3">
              <button
                type="button"
                onClick={() => toggleCard("partners")}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full border",
                    connectedPartnersCount > 0
                      ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                      : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
                  )}
                >
                  <Truck size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[#09090B]">{t("partners.title")}</span>
                    <AdminStatusText tone={connectedPartnersCount > 0 ? "success" : "neutral"}>
                      {connectedPartnersCount > 0
                        ? t("partners.connectedCount", { count: connectedPartnersCount })
                        : t("partners.status.notConnected")}
                    </AdminStatusText>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#71717A]">{t("partners.description")}</span>
                </span>
              </button>
              <button
                type="button"
                aria-expanded={expandedCard === "partners"}
                onClick={() => toggleCard("partners")}
                className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7 shrink-0")}
              >
                <ChevronDown
                  size={15}
                  className={cn("text-[#71717A] transition-transform", expandedCard === "partners" && "rotate-180")}
                  aria-hidden
                />
              </button>
            </div>

            {expandedCard === "partners" && (
              <div className="space-y-4 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-4">
                <ol className="space-y-2.5">
                  {partners.map((partner) => {
                    const meta = PARTNER_META[partner.code];
                    const isExpanded = expandedPartner === partner.code;
                    const pendingToken = tokenDraft[partner.code];
                    const hasPendingNewToken = typeof pendingToken === "string" && pendingToken.trim().length > 0;
                    const markedCleared = pendingToken === null;
                    const effectiveHasToken = hasPendingNewToken || (partner.hasToken && !markedCleared);
                    const configured = isPartnerConfigured({ ...partner, hasToken: effectiveHasToken });
                    const showToken = Boolean(revealedTokens[partner.code]);
                    const isTesting = testPartner.isPending && testPartner.variables?.code === partner.code;

                    return (
                      <li
                        key={partner.code}
                        className={cn(
                          "overflow-hidden rounded-xl border transition-colors",
                          partner.enabled ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-white/80"
                        )}
                      >
                        <div className="flex items-center gap-2 px-3.5 py-3">
                          <button
                            type="button"
                            onClick={() => setExpandedPartner(isExpanded ? null : partner.code)}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
                          >
                            <span
                              className={cn(
                                "grid size-9 shrink-0 place-items-center rounded-full border",
                                partner.enabled
                                  ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                                  : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
                              )}
                            >
                              <Truck size={16} aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span
                                  className={cn(
                                    "text-sm font-medium",
                                    partner.enabled ? "text-[#09090B]" : "text-[#52525B]"
                                  )}
                                >
                                  {t(`partners.name.${partner.code}`)}
                                </span>
                                <AdminStatusText
                                  tone={configured ? "success" : partner.enabled ? "warning" : "neutral"}
                                >
                                  {configured
                                    ? t("partners.status.connected")
                                    : partner.enabled
                                      ? t("partners.status.incomplete")
                                      : t("partners.status.notConnected")}
                                </AdminStatusText>
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-[#71717A]">
                                {partner.shopName
                                  ? `${partner.shopName}${partner.shopId ? ` · #${partner.shopId}` : ""}`
                                  : t(`partners.summary.${partner.code}`)}
                              </span>
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <AdminSwitch
                              checked={partner.enabled}
                              onChange={(enabled) => {
                                setPartner(partner.code, { enabled });
                                if (enabled) setExpandedPartner(partner.code);
                              }}
                              label={t(`partners.name.${partner.code}`)}
                            />
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => setExpandedPartner(isExpanded ? null : partner.code)}
                              className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                            >
                              <ChevronDown
                                size={15}
                                className={cn("text-[#71717A] transition-transform", isExpanded && "rotate-180")}
                                aria-hidden
                              />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="space-y-4 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-4">
                            <div className="rounded-lg border border-[#E4E4E7] bg-white p-3 text-xs text-[#52525B]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-medium text-[#09090B]">{t("partners.guideTitle")}</p>
                                <a
                                  href={meta.portalUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-[#18181B] underline decoration-[#D4D4D8] underline-offset-2 hover:decoration-[#18181B]"
                                >
                                  {t("partners.openPortal")} <ExternalLink size={12} aria-hidden />
                                </a>
                              </div>
                              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[#71717A]">
                                <li>{t(`partners.steps.${partner.code}.step1`)}</li>
                                <li>{t(`partners.steps.${partner.code}.step2`)}</li>
                                <li>{t(`partners.steps.${partner.code}.step3`)}</li>
                              </ol>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <AdminTextField
                                autoComplete="off"
                                label={t("partners.field.shopName")}
                                placeholder={t("partners.field.shopNamePlaceholder")}
                                value={partner.shopName}
                                onValueChange={(shopName) => setPartner(partner.code, { shopName })}
                                maxLength={120}
                              />

                              {meta.needsShopId && (
                                <AdminTextField
                                  autoComplete="off"
                                  required={partner.code === "GHN" && partner.enabled}
                                  label={t(`partners.field.shopId.${partner.code}`)}
                                  placeholder={t(`partners.field.shopIdPlaceholder.${partner.code}`)}
                                  value={partner.shopId}
                                  onValueChange={(shopId) => setPartner(partner.code, { shopId: shopId.trim() })}
                                  maxLength={60}
                                  inputClassName="font-mono"
                                />
                              )}

                              <div className={cn(!meta.needsShopId && "sm:col-span-2")}>
                                <AdminTextField
                                  required={partner.enabled && !effectiveHasToken}
                                  label={t("partners.field.token")}
                                  hint={t("partners.field.tokenHint")}
                                  type={showToken ? "text" : "password"}
                                  autoComplete="new-password"
                                  value={typeof pendingToken === "string" ? pendingToken : ""}
                                  onValueChange={(next) => onTokenChange(partner.code, next)}
                                  placeholder={
                                    partner.hasToken && !markedCleared
                                      ? t("partners.field.tokenSavedPlaceholder", { masked: partner.tokenMasked })
                                      : t("partners.field.tokenPlaceholder")
                                  }
                                  suffix={
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRevealedTokens((cur) => ({ ...cur, [partner.code]: !cur[partner.code] }))
                                      }
                                      aria-label={showToken ? t("partners.hideToken") : t("partners.showToken")}
                                      className="cursor-pointer text-[#71717A] hover:text-[#09090B]"
                                    >
                                      {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
                                    </button>
                                  }
                                  inputClassName="font-mono"
                                />
                              </div>

                              <AdminTextField
                                autoComplete="off"
                                label={t("partners.field.note")}
                                placeholder={t("partners.field.notePlaceholder")}
                                value={partner.note}
                                onValueChange={(note) => setPartner(partner.code, { note })}
                                maxLength={200}
                              />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div className="flex flex-wrap items-center gap-4">
                                {meta.supportsSandbox && (
                                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#52525B]">
                                    <AdminSwitch
                                      checked={partner.sandbox}
                                      onChange={(sandbox) => setPartner(partner.code, { sandbox })}
                                      label={t("partners.field.sandbox")}
                                    />
                                    <span>{t("partners.field.sandbox")}</span>
                                  </label>
                                )}
                                {partner.hasToken && !markedCleared && (
                                  <button
                                    type="button"
                                    onClick={() => onTokenChange(partner.code, null)}
                                    className="inline-flex cursor-pointer items-center gap-1 text-xs text-rose-600 hover:underline"
                                  >
                                    <Trash2 size={12} aria-hidden /> {t("partners.clearToken")}
                                  </button>
                                )}
                                {markedCleared && (
                                  <button
                                    type="button"
                                    onClick={() => onTokenChange(partner.code, undefined)}
                                    className="cursor-pointer text-xs text-[#52525B] underline hover:text-[#09090B]"
                                  >
                                    {t("partners.keepSavedToken")}
                                  </button>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={!effectiveHasToken || isTesting}
                                onClick={() => testPartner.mutate(partner)}
                                className={ADMIN_SECONDARY_BUTTON_CLASS}
                              >
                                {isTesting ? (
                                  <Loader2 size={14} className="animate-spin" aria-hidden />
                                ) : (
                                  <CheckCircle2 size={14} aria-hidden />
                                )}
                                {isTesting ? t("partners.testing") : t("partners.testConnection")}
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>

                {/* Cân nặng mặc định & Phí giao tiêu chuẩn dự phòng */}
                <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
                  <div className="mb-3 flex items-start gap-2">
                    <Package size={16} className="mt-0.5 shrink-0 text-[#52525B]" aria-hidden />
                    <div>
                      <h4 className="text-sm font-semibold text-[#09090B]">{t("shipping.fallback.title")}</h4>
                      <p className="mt-0.5 text-xs text-[#71717A]">{t("shipping.fallback.description")}</p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <AdminTextField
                      label={t("shipping.fallback.defaultWeight")}
                      hint={t("shipping.fallback.defaultWeightHint")}
                      inputMode="numeric"
                      suffix="g"
                      value={String(fallbackShipping.defaultWeightGrams)}
                      onValueChange={(next) =>
                        setFallback({
                          defaultWeightGrams: Math.min(50_000, Math.max(50, Number(next.replace(/\D/g, "") || 500))),
                        })
                      }
                      inputClassName="font-mono tabular-nums"
                    />
                    <AdminTextField
                      label={t("shipping.fallback.baseFee")}
                      mask="currency"
                      suffix="₫"
                      inputMode="numeric"
                      value={formatDigits(fallbackShipping.baseFee)}
                      onValueChange={(next) => setFallback({ baseFee: parseDigits(next) ?? 0 })}
                      inputClassName="font-mono tabular-nums"
                    />
                    <AdminTextField
                      label={t("shipping.fallback.extraFee")}
                      mask="currency"
                      suffix="₫"
                      inputMode="numeric"
                      value={formatDigits(fallbackShipping.extraItemFee)}
                      onValueChange={(next) => setFallback({ extraItemFee: parseDigits(next) ?? 0 })}
                      inputClassName="font-mono tabular-nums"
                    />
                    <AdminField
                      label={t("shipping.fallback.eta")}
                      error={fallbackEtaInvalid ? t("issue.FALLBACK_ETA_INVALID") : undefined}
                    >
                      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                        <AdminTextField
                          aria-label={t("shipping.etaMin")}
                          inputMode="numeric"
                          value={String(fallbackShipping.etaMinDays)}
                          onValueChange={(next) =>
                            setFallback({ etaMinDays: Math.min(30, Number(next.replace(/\D/g, "") || 0)) })
                          }
                          suffix={<span className="text-xs text-[#A1A1AA]">{t("zones.days")}</span>}
                          inputClassName="font-mono tabular-nums"
                        />
                        <span className="text-[#71717A]" aria-hidden>
                          –
                        </span>
                        <AdminTextField
                          aria-label={t("shipping.etaMax")}
                          inputMode="numeric"
                          value={String(fallbackShipping.etaMaxDays)}
                          onValueChange={(next) =>
                            setFallback({ etaMaxDays: Math.min(30, Number(next.replace(/\D/g, "") || 0)) })
                          }
                          suffix={<span className="text-xs text-[#A1A1AA]">{t("zones.days")}</span>}
                          inputClassName="font-mono tabular-nums"
                        />
                      </div>
                    </AdminField>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-[#E4E4E7] pt-3">
                    <span className="text-xs text-[#52525B]">{t("shipping.freeShipEligible")}</span>
                    <AdminSwitch
                      checked={fallbackShipping.freeShipEligible}
                      onChange={(freeShipEligible) => setFallback({ freeShipEligible })}
                      label={t("shipping.freeShipEligible")}
                    />
                  </div>
                </div>
              </div>
            )}
          </li>

          {/* 4. Giao hàng quốc tế */}
          <li
            className={cn(
              "overflow-hidden rounded-xl border transition-colors",
              settings.internationalShippingEnabled ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-[#FAFAFA]/70"
            )}
          >
            <div className="flex items-center gap-2 px-3.5 py-3">
              <button
                type="button"
                onClick={() => toggleCard("international")}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full border",
                    settings.internationalShippingEnabled
                      ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                      : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
                  )}
                >
                  <Globe size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-sm font-medium",
                      settings.internationalShippingEnabled ? "text-[#09090B]" : "text-[#52525B]"
                    )}
                  >
                    {t("zones.internationalTitle")}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#71717A]">
                    {t("zones.internationalDescription")}
                  </span>
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-1.5">
                <AdminSwitch
                  checked={settings.internationalShippingEnabled}
                  onChange={(internationalShippingEnabled) => {
                    update((s) => ({ ...s, internationalShippingEnabled }));
                    if (internationalShippingEnabled) setExpandedCard("international");
                  }}
                  label={t("zones.internationalTitle")}
                />
                <button
                  type="button"
                  aria-expanded={expandedCard === "international"}
                  onClick={() => toggleCard("international")}
                  className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                >
                  <ChevronDown
                    size={15}
                    className={cn(
                      "text-[#71717A] transition-transform",
                      expandedCard === "international" && "rotate-180"
                    )}
                    aria-hidden
                  />
                </button>
              </div>
            </div>

            {expandedCard === "international" && (
              <div className="space-y-3 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#71717A]">{t("shipping.intl.hint")}</p>
                  <button
                    type="button"
                    disabled={!settings.internationalShippingEnabled}
                    onClick={addIntlZone}
                    className={ADMIN_SECONDARY_BUTTON_CLASS}
                  >
                    <Plus size={14} aria-hidden /> {t("shipping.intl.addZone")}
                  </button>
                </div>

                <fieldset
                  disabled={!settings.internationalShippingEnabled}
                  className={cn("space-y-2.5 transition-opacity", !settings.internationalShippingEnabled && "opacity-50")}
                >
                  {settings.internationalZones.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#D4D4D8] bg-white px-4 py-6 text-center text-xs text-[#71717A]">
                      {t("shipping.intl.empty")}
                    </p>
                  ) : (
                    <ol className="space-y-2.5">
                      {settings.internationalZones.map((zone) => (
                        <InternationalZoneItem
                          key={zone.id}
                          zone={zone}
                          allZones={settings.internationalZones}
                          countries={countries}
                          disabled={!settings.internationalShippingEnabled}
                          expanded={expandedIntlZoneId === zone.id}
                          onToggleExpand={() =>
                            setExpandedIntlZoneId((cur) => (cur === zone.id ? null : zone.id))
                          }
                          onChange={(patch) => updateIntlZone(zone.id, patch)}
                          onToggleCountry={(iso2, checked) => toggleIntlZoneCountry(zone.id, iso2, checked)}
                          onDelete={() => deleteIntlZone(zone.id)}
                        />
                      ))}
                    </ol>
                  )}
                  <p className="px-1 text-xs text-[#71717A]">{t("shipping.internationalFallbackNote")}</p>
                </fieldset>
              </div>
            )}
          </li>
        </ol>
      )}

      {section === "pause" && (
        <div className="space-y-4">
          <SwitchRow
            className="py-0"
            label={t("fulfillment.pause")}
            hint={t("fulfillment.pauseHint")}
            checked={deliveryPause !== null}
            onChange={(on) => setDeliveryPause(on ? { from: "", to: "", message: "" } : null)}
          >
            {deliveryPause && (
              <div className="space-y-3 border-t border-dashed border-[#E4E4E7] pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <AdminField label={t("fulfillment.pauseFrom")} required>
                    <AdminDatePicker
                      value={deliveryPause.from}
                      onChange={(from) => setDeliveryPause({ ...deliveryPause, from })}
                    />
                  </AdminField>
                  <AdminField label={t("fulfillment.pauseTo")} required>
                    <AdminDatePicker
                      value={deliveryPause.to}
                      min={deliveryPause.from}
                      onChange={(to) => setDeliveryPause({ ...deliveryPause, to })}
                    />
                  </AdminField>
                </div>
                <AdminTextArea
                  label={t("fulfillment.pauseMessage")}
                  hint={t("fulfillment.pauseMessageHint")}
                  rows={3}
                  maxLength={160}
                  value={deliveryPause.message}
                  onChange={(event) => setDeliveryPause({ ...deliveryPause, message: event.target.value })}
                  placeholder={t("fulfillment.pausePlaceholder")}
                />
              </div>
            )}
          </SwitchRow>
        </div>
      )}

      {section === "advanced" && (
        <div className="space-y-5">
          <SettingsSection
            id="free"
            title={t("free.title")}
            description={t("free.description")}
            aside={
              <AdminSwitch
                checked={freeShipping.enabled}
                onChange={(enabled) => setFree({ enabled })}
                label={t("free.title")}
              />
            }
          >
            {freeShipping.enabled && (
              <div className="space-y-4">
                <AdminTextField
                  label={t("free.threshold")}
                  hint={t("free.thresholdHint")}
                  mask="currency"
                  suffix="₫"
                  inputMode="numeric"
                  value={formatDigits(freeShipping.threshold)}
                  onValueChange={(next) => setFree({ threshold: parseDigits(next) ?? 0 })}
                  inputClassName="font-mono tabular-nums"
                />
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#3F3F46]">{t("free.tailored")}</p>
                    <p className="mt-0.5 text-xs text-[#71717A]">{t("free.tailoredHint")}</p>
                  </div>
                  <AdminSwitch
                    checked={freeShipping.tailoredAlwaysFree}
                    onChange={(tailoredAlwaysFree) => setFree({ tailoredAlwaysFree })}
                    label={t("free.tailored")}
                  />
                </div>
              </div>
            )}
          </SettingsSection>

          <div className="border-t border-dashed border-[#E4E4E7] pt-5">
            {locale === "vi" ? (
              <SwitchRow
                className="py-0"
                label={t("advancedPayment.internationalTitle")}
                hint={t("advancedPayment.internationalHint")}
                checked={settings.internationalPaymentEnabled}
                onChange={(internationalPaymentEnabled) => update((s) => ({ ...s, internationalPaymentEnabled }))}
              />
            ) : (
              <SwitchRow
                className="py-0"
                label={t("advancedPayment.domesticTitle")}
                hint={t("advancedPayment.domesticHint")}
                checked={settings.domesticPaymentEnabled}
                onChange={(domesticPaymentEnabled) => update((s) => ({ ...s, domesticPaymentEnabled }))}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

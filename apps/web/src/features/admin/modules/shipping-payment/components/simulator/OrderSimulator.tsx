"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Calculator, Globe, Minus, Plus } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminSwitch, AdminTextField } from "@/features/admin/core/ui";
import { getCountryStatesAction, getProvinceWardsAction, getStateCitiesAction } from "../../actions/settings.actions";
import { type CountryOption, type Province, type ShippingPaymentSettings } from "../../types/shippingPayment.types";
import {
  SHOP_TIME_ZONE,
  deliveryWindow,
  paymentOptions,
  quoteInternationalShipping,
  quoteShipping,
  resolvePaymentChannelsForLocale,
} from "../../utils/shippingRules";
import { AdminSearchSelect, formatDigits, parseDigits } from "../shared/SettingsParts";

/**
 * Thử tính một đơn theo mô hình lai:
 * - Việt Nam (VN): 34 Tỉnh/Thành → Phường/Xã (provinces.open-api.vn v2, bỏ cấp huyện) + COD / Chuyển khoản / Cọc.
 * - Quốc tế (khác VN): Quốc gia → Bang/Tỉnh → Thành phố (@countrystatecity/countries) + Postal/ZIP + SWIFT/PayPal.
 */
export function OrderSimulator({
  settings,
  provinces,
  countries,
  now,
  className,
}: {
  settings: ShippingPaymentSettings;
  provinces: Province[];
  countries: CountryOption[];
  now: string;
  className?: string;
}) {
  const t = useTranslations("AdminPage.shippingPayment");
  const locale = useLocale() as Locale;
  const format = useFormatter();

  const [countryCode, setCountryCode] = useState("VN");
  const [provinceCode, setProvinceCode] = useState("HN");
  const [wardCode, setWardCode] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [cityName, setCityName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [subtotal, setSubtotal] = useState<number | null>(1_890_000);
  const [items, setItems] = useState(1);
  const [hasTailored, setHasTailored] = useState(false);
  const [verifiedPhone, setVerifiedPhone] = useState(false);
  const [pickup, setPickup] = useState(false);
  const [giftWrap, setGiftWrap] = useState(false);

  const isVietnam = countryCode === "VN";
  const selectedProvince = isVietnam ? (provinces.find((province) => province.code === provinceCode) ?? null) : null;
  const selectedCountry = countries.find((country) => country.iso2 === countryCode) ?? null;

  const wardsQuery = useQuery({
    queryKey: ["admin-province-wards", selectedProvince?.apiCode ?? 0],
    enabled: isVietnam && Boolean(selectedProvince?.apiCode),
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      if (!selectedProvince) return [];
      const res = await getProvinceWardsAction({ apiCode: selectedProvince.apiCode });
      return res.success ? res.data : [];
    },
  });

  const statesQuery = useQuery({
    queryKey: ["admin-world-states", countryCode],
    enabled: !isVietnam && Boolean(countryCode),
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const res = await getCountryStatesAction({ countryCode });
      return res.success ? res.data : [];
    },
  });

  const citiesQuery = useQuery({
    queryKey: ["admin-world-cities", countryCode, stateCode],
    enabled: !isVietnam && Boolean(countryCode) && Boolean(stateCode),
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const res = await getStateCitiesAction({ countryCode, stateCode });
      return res.success ? res.data : [];
    },
  });

  const wards = wardsQuery.data ?? [];
  const states = statesQuery.data ?? [];
  const cities = citiesQuery.data ?? [];

  const pickupCarrier = settings.carriers.find((carrier) => carrier.kind === "PICKUP" && carrier.isActive);
  const usePickup = isVietnam && pickup && Boolean(pickupCarrier);
  const value = subtotal ?? 0;

  const domesticQuote = quoteShipping(settings, { provinceCode, subtotal: value, items, hasTailored, pickup: usePickup });
  const intlQuote = quoteInternationalShipping(settings, { countryCode, subtotal: value, items, hasTailored });

  const fee = isVietnam ? domesticQuote.fee : intlQuote.fee;
  const rawFee = isVietnam ? domesticQuote.rawFee : intlQuote.rawFee;
  const freeReason = isVietnam ? domesticQuote.freeReason : intlQuote.freeReason;
  const missingForFree = isVietnam ? domesticQuote.missingForFree : intlQuote.missingForFree;
  const etaMinDays = isVietnam ? domesticQuote.etaMinDays : intlQuote.etaMinDays;
  const etaMaxDays = isVietnam ? domesticQuote.etaMaxDays : intlQuote.etaMaxDays;
  const deliverable = isVietnam ? usePickup || domesticQuote.zone !== null : intlQuote.zone !== null;

  const wrapFee = giftWrap && settings.fulfillment.giftWrapEnabled ? settings.fulfillment.giftWrapFee : 0;
  const total = value + fee + wrapFee;
  const options = paymentOptions(settings, { total, hasTailored, verifiedPhone });
  const eta = deliveryWindow(now, settings.fulfillment.prepDays, settings.fulfillment.cutoffTime, etaMinDays, etaMaxDays);
  const pause = settings.fulfillment.pause;
  const hitsPause = Boolean(pause?.from && pause?.to && eta.from <= pause.to && eta.to >= pause.from);
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T12:00:00+07:00`), { weekday: "short", day: "numeric", month: "numeric", timeZone: SHOP_TIME_ZONE });

  const { swift, paypal } = settings.bank.international;
  const paymentChannels = resolvePaymentChannelsForLocale(settings, isVietnam ? "vi" : "en");

  const row = (label: string, amount: string, note?: string, strong?: boolean) => (
    <div className="flex items-start justify-between gap-3">
      <span className={cn("text-sm", strong ? "font-semibold text-[#09090B]" : "text-[#52525B]")}>
        {label}
        {note && <span className="block text-xs font-normal text-[#71717A]">{note}</span>}
      </span>
      <span className={cn("shrink-0 font-mono tabular-nums text-[#09090B]", strong ? "text-body font-semibold" : "text-sm")}>{amount}</span>
    </div>
  );

  return (
    <section className={cn(ADMIN_CARD_CLASS, "@container p-4 sm:p-5", className)}>
      <header className="mb-4 flex items-center gap-2">
        <Calculator size={18} className="text-[#71717A]" aria-hidden />
        <div>
          <h2 className="text-lg font-semibold text-[#09090B]">{t("sim.title")}</h2>
          <p className="text-xs text-[#71717A]">{t("sim.description")}</p>
        </div>
      </header>

      <div className="grid gap-5 @xl:grid-cols-2">
        {/* Nhập */}
        <div className="space-y-3">
          <AdminSearchSelect
            label={t("sim.country")}
            value={countryCode}
            onChange={(next) => {
              setCountryCode(next);
              setWardCode("");
              setStateCode("");
              setCityName("");
              setPostalCode("");
            }}
            placeholder={t("sim.countryPlaceholder")}
            searchPlaceholder={t("sim.countrySearch")}
            emptyText={t("sim.noMatch")}
            options={countries.map((country) => ({
              value: country.iso2,
              label: country.name,
              sublabel: country.iso2,
              keywords: `${country.name} ${country.iso2} ${country.region}`,
            }))}
            className="h-10 w-full"
          />

          {isVietnam ? (
            <>
              <AdminSearchSelect
                label={t("sim.province")}
                value={provinceCode}
                onChange={(next) => {
                  setProvinceCode(next);
                  setWardCode("");
                }}
                placeholder={t("sim.provincePlaceholder")}
                searchPlaceholder={t("sim.provinceSearch")}
                emptyText={t("sim.noMatch")}
                options={provinces.map((province) => ({
                  value: province.code,
                  label: province.name,
                  sublabel: province.fullName !== province.name ? province.fullName : undefined,
                  keywords: `${province.name} ${province.fullName} ${province.code}`,
                }))}
                className="h-10 w-full"
              />
              <AdminSearchSelect
                label={t("sim.ward")}
                value={wardCode}
                onChange={setWardCode}
                loading={wardsQuery.isLoading}
                disabled={!selectedProvince || wardsQuery.isLoading}
                placeholder={wardsQuery.isLoading ? t("sim.wardLoading") : t("sim.wardPlaceholder")}
                searchPlaceholder={t("sim.wardSearch")}
                emptyText={t("sim.noMatch")}
                options={wards.map((ward) => ({
                  value: String(ward.code),
                  label: ward.name,
                  keywords: `${ward.name} ${ward.divisionType}`,
                }))}
                className="h-10 w-full"
              />
            </>
          ) : (
            <>
              <AdminSearchSelect
                label={t("sim.state")}
                value={stateCode}
                onChange={(next) => {
                  setStateCode(next);
                  setCityName("");
                }}
                loading={statesQuery.isLoading}
                disabled={statesQuery.isLoading || states.length === 0}
                placeholder={statesQuery.isLoading ? t("sim.stateLoading") : t("sim.statePlaceholder")}
                searchPlaceholder={t("sim.stateSearch")}
                emptyText={t("sim.noMatch")}
                options={states.map((state) => ({
                  value: state.iso2,
                  label: state.name,
                  sublabel: state.iso2,
                  keywords: `${state.name} ${state.iso2}`,
                }))}
                className="h-10 w-full"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <AdminSearchSelect
                  label={t("sim.city")}
                  value={cityName}
                  onChange={setCityName}
                  loading={citiesQuery.isLoading}
                  disabled={!stateCode || citiesQuery.isLoading || cities.length === 0}
                  placeholder={citiesQuery.isLoading ? t("sim.cityLoading") : t("sim.cityPlaceholder")}
                  searchPlaceholder={t("sim.citySearch")}
                  emptyText={t("sim.noMatch")}
                  options={cities.map((city) => ({
                    value: city.name,
                    label: city.name,
                  }))}
                  className="h-10 w-full"
                />
                <AdminTextField
                  aria-label={t("sim.postalCode")}
                  placeholder={t("sim.postalPlaceholder")}
                  value={postalCode}
                  onValueChange={setPostalCode}
                  maxLength={20}
                  inputClassName="font-mono"
                />
              </div>
            </>
          )}

          <AdminTextField
            label={t("sim.subtotal")}
            mask="currency"
            suffix="₫"
            inputMode="numeric"
            value={formatDigits(subtotal)}
            onValueChange={(next) => setSubtotal(parseDigits(next))}
            inputClassName="font-mono tabular-nums"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[#3F3F46]">{t("sim.items")}</span>
            <div className="flex items-center rounded-lg border border-[#E4E4E7]">
              <button
                type="button"
                onClick={() => setItems((n) => Math.max(1, n - 1))}
                aria-label={t("sim.less")}
                className="grid size-8 cursor-pointer place-items-center text-[#52525B] hover:text-[#09090B]"
              >
                <Minus size={14} />
              </button>
              <span className="w-8 text-center font-mono text-sm tabular-nums">{items}</span>
              <button
                type="button"
                onClick={() => setItems((n) => Math.min(20, n + 1))}
                aria-label={t("sim.more")}
                className="grid size-8 cursor-pointer place-items-center text-[#52525B] hover:text-[#09090B]"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
          {(
            [
              ["tailored", hasTailored, setHasTailored, true],
              ["verifiedPhone", verifiedPhone, setVerifiedPhone, isVietnam && settings.cod.verifiedPhoneOnly],
              ["pickup", pickup, setPickup, isVietnam && Boolean(pickupCarrier)],
              ["giftWrap", giftWrap, setGiftWrap, settings.fulfillment.giftWrapEnabled],
            ] as const
          ).map(([key, checked, set, available]) =>
            available ? (
              <div key={key} className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#3F3F46]">{t(`sim.${key}`)}</span>
                <AdminSwitch checked={checked} onChange={set} label={t(`sim.${key}`)} />
              </div>
            ) : null
          )}
        </div>

        {/* Kết quả */}
        <div className="space-y-3 @xl:border-l @xl:border-dashed @xl:border-[#E4E4E7] @xl:pl-5">
          {!deliverable ? (
            <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
              {isVietnam
                ? t("sim.noZone", { province: selectedProvince?.name ?? "" })
                : settings.internationalShippingEnabled
                  ? t("sim.noIntlZone", { country: selectedCountry?.name ?? countryCode })
                  : t("sim.intlDisabled")}
            </p>
          ) : (
            <>
              <p className="flex items-center gap-1.5 text-xs text-[#71717A]">
                {!isVietnam && <Globe size={13} aria-hidden />}
                {usePickup
                  ? pickupCarrier?.name
                  : isVietnam
                    ? t("sim.zoneLine", { zone: domesticQuote.zone?.name ?? "", carrier: domesticQuote.carrier?.name ?? "—" })
                    : t("sim.zoneLine", { zone: intlQuote.zone?.name ?? "", carrier: intlQuote.zone?.carrierName ?? "—" })}
              </p>
              <div className="space-y-2">
                {row(t("sim.subtotal"), formatVnd(value, locale))}
                {row(
                  t("sim.shipping"),
                  fee === 0 ? (rawFee > 0 ? "0 ₫" : t("sim.free")) : formatVnd(fee, locale),
                  freeReason
                    ? rawFee > 0
                      ? t(`sim.freeReason.${freeReason}`, { amount: formatVnd(rawFee, locale) })
                      : t(`sim.freeReason.${freeReason}`, { amount: "" })
                    : missingForFree
                      ? t("sim.missing", { amount: formatVnd(missingForFree, locale) })
                      : undefined
                )}
                {wrapFee > 0 && row(t("sim.giftWrap"), formatVnd(wrapFee, locale))}
                <div className="border-t border-dashed border-[#E4E4E7] pt-2">{row(t("sim.total"), formatVnd(total, locale), undefined, true)}</div>
              </div>

              <div className="rounded-lg bg-[#FAFAFA] px-3 py-2.5 text-sm">
                <p className="text-xs text-[#71717A]">{hasTailored ? t("sim.etaTailoredLabel") : t("sim.etaLabel")}</p>
                <p className="mt-0.5 text-[#09090B]">
                  {hasTailored
                    ? t("sim.etaTailored", { min: etaMinDays, max: etaMaxDays })
                    : eta.from === eta.to
                      ? day(eta.from)
                      : `${day(eta.from)} – ${day(eta.to)}`}
                </p>
                {hitsPause && !hasTailored && <p className="mt-1 text-xs text-amber-700">{t("sim.pauseHit")}</p>}
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-[#71717A]">{t("sim.methods")}</p>
                {paymentChannels.availableChannels.length === 0 && !isVietnam ? (
                  <p className="rounded-lg border border-dashed border-[#E4E4E7] px-3 py-2.5 text-xs text-[#71717A]">
                    {t("sim.noIntlPayment")}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {paymentChannels.availableChannels.map((channel) =>
                      channel === "domestic" ? (
                        <ul key="domestic" className="space-y-1.5">
                          {options
                            .filter((option) => isVietnam || option.method !== "COD")
                            .map((option) => (
                              <li
                                key={option.method}
                                className={cn("rounded-lg border px-3 py-2", option.block ? "border-dashed border-[#E4E4E7]" : "border-[#E4E4E7] bg-white")}
                              >
                                <p className={cn("flex items-center justify-between gap-2 text-sm", option.block ? "text-[#A1A1AA]" : "text-[#09090B]")}>
                                  <span>{t(`methods.name.${option.method}`)}</span>
                                  {!option.block && option.prepay > 0 && (
                                    <span className="font-mono text-xs tabular-nums">{t("sim.prepay", { amount: formatVnd(option.prepay, locale) })}</span>
                                  )}
                                </p>
                                <p className="mt-0.5 text-xs text-[#71717A]">
                                  {option.block
                                    ? t(`sim.block.${option.block}`)
                                    : option.onDelivery === 0
                                      ? t("sim.paidUpfront")
                                      : t("sim.onDelivery", { amount: formatVnd(option.onDelivery, locale) })}
                                </p>
                              </li>
                            ))}
                        </ul>
                      ) : (
                        <ul key="international" className="space-y-1.5">
                          {swift.enabled && (
                            <li className="rounded-lg border border-[#E4E4E7] bg-white px-3 py-2">
                              <p className="flex items-center justify-between gap-2 text-sm text-[#09090B]">
                                <span>{t("international.swift.title")}</span>
                                <span className="font-mono text-xs tabular-nums">{formatVnd(total, locale)}</span>
                              </p>
                              <p className="mt-0.5 font-mono text-xs text-[#71717A]">SWIFT: {swift.swiftCode || "—"}</p>
                            </li>
                          )}
                          {paypal.enabled && (
                            <li className="rounded-lg border border-[#E4E4E7] bg-white px-3 py-2">
                              <p className="flex items-center justify-between gap-2 text-sm text-[#09090B]">
                                <span>{t("international.paypal.title")}</span>
                                <span className="font-mono text-xs tabular-nums">{formatVnd(total, locale)}</span>
                              </p>
                              <p className="mt-0.5 truncate font-mono text-xs text-[#71717A]">{paypal.account || "—"}</p>
                            </li>
                          )}
                        </ul>
                      )
                    )}
                    {isVietnam && !paymentChannels.domesticReady && (
                      <ul className="space-y-1.5">
                        {options
                          .filter((option) => option.method === "COD")
                          .map((option) => (
                            <li
                              key={option.method}
                              className={cn("rounded-lg border px-3 py-2", option.block ? "border-dashed border-[#E4E4E7]" : "border-[#E4E4E7] bg-white")}
                            >
                              <p className={cn("flex items-center justify-between gap-2 text-sm", option.block ? "text-[#A1A1AA]" : "text-[#09090B]")}>
                                <span>{t(`methods.name.${option.method}`)}</span>
                              </p>
                              <p className="mt-0.5 text-xs text-[#71717A]">
                                {option.block ? t(`sim.block.${option.block}`) : t("sim.onDelivery", { amount: formatVnd(option.onDelivery, locale) })}
                              </p>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

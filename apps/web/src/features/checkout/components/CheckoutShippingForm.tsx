"use client";

import React, { useMemo, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, MapPin, Plus, Store, Tag, Truck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { VIETNAM_PROVINCES, type PublicShippingPayment } from "@repo/shared/shipping-payment";
import { localizedSetting } from "@repo/shared/storefront-settings";
import { ActionButton } from "@/components/shared/ActionButton";
import { ActionLink } from "@/components/shared/ActionLink";
import { SearchSelectField, foldVietnameseText } from "@/components/shared/SearchSelectField";
import { TextAreaField } from "@/components/shared/TextAreaField";
import { TextField } from "@/components/shared/TextField";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import { getCheckoutWards, type CheckoutSavedAddress } from "../api/checkout.api";
import { ORDER_NOTES_MAX_LENGTH } from "../validations/checkout.validation";
import { type ShippingData, type ShippingFormInput } from "../types/checkout.types";
import { CheckoutStepCard } from "./CheckoutStepCard";

/** Phân cấp chữ chuẩn UX: tiêu đề nhóm Playfair 16px, nhãn ô nhập Inter 13px thường (không in hoa giãn chữ) */
const GROUP_TITLE_CLASS = "font-[family-name:var(--font-playfair)] text-base font-semibold leading-snug text-(--text-main)";
const FIELD_LABEL_CLASS = "text-[13px] font-medium normal-case tracking-normal text-(--text-main)/90";
const FIELD_BOX_CLASS = "mt-1.5 rounded-[3px]";
const FIELD_INPUT_CLASS = "text-sm placeholder:text-[13px]";

interface CheckoutShippingFormProps {
  form: UseFormReturn<ShippingFormInput, unknown, ShippingData>;
  onSubmit: (event?: React.BaseSyntheticEvent) => Promise<void>;
  config?: PublicShippingPayment;
  savedAddresses?: CheckoutSavedAddress[];
  isQuoting: boolean;
  savedVoucherCode?: string;
  onClearSavedVoucher?: () => void;
}

/**
 * Bước 1 — thông tin giao hàng:
 * - Phân cấp chữ 3 tầng rõ ràng: tiêu đề nhóm (Playfair 16px) → nhãn ô (sans-serif 13px chữ thường) → ô nhập đồng nhất 40px.
 * - Bỏ `<fieldset border-t><legend>` để tránh đường kẻ cắt ngang chữ; đặt công tắc "Giao tận nơi / Nhận tại tiệm" gọn ngay cùng hàng tiêu đề địa chỉ.
 * - Mã giảm giá & Ghi chú thu gọn có nút đóng/mở gọn, khi mở cả 2 xếp lưới gọn không đẩy nút hành động tràn xuống quá xa.
 */
export function CheckoutShippingForm({
  form,
  onSubmit,
  config,
  savedAddresses = [],
  isQuoting,
  savedVoucherCode,
  onClearSavedVoucher,
}: CheckoutShippingFormProps) {
  const t = useTranslations("CheckoutPage");
  const locale = useLocale();
  const notify = useNotify();
  const {
    register,
    control,
    setValue,
    clearErrors,
    formState: { errors, submitCount },
  } = form;

  const [pickupId, provinceCode, wardCode, wardName, voucherCode, notes] = useWatch({
    control,
    name: ["pickupLocationId", "provinceCode", "wardCode", "ward", "voucherCode", "notes"],
  });

  const [showVoucher, setShowVoucher] = useState(Boolean(savedVoucherCode));
  const [showNotes, setShowNotes] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [pendingWardMatch, setPendingWardMatch] = useState<string | null>(null);

  const wards = useQuery({
    queryKey: ["checkout", "wards", provinceCode],
    queryFn: ({ signal }) => getCheckoutWards(provinceCode, signal),
    enabled: !pickupId && Boolean(provinceCode),
    staleTime: 60 * 60 * 1000,
  });

  const pickupLocations = config?.pickup.enabled ? config.pickup.locations : [];
  const hasPickupOption = pickupLocations.length > 0;
  const deliveryPaused = Boolean(config?.delivery.paused && !pickupId);
  const loadingWards = Boolean(provinceCode && !pickupId && wards.isPending);

  const provinceOptions = useMemo(
    () =>
      VIETNAM_PROVINCES.map((province) => ({
        value: province.code,
        label: province.name,
        sublabel: province.fullName,
        keywords: `${province.name} ${province.fullName} ${province.code}`,
      })),
    []
  );

  const wardOptions = useMemo(
    () =>
      (wards.data ?? []).map((ward) => ({
        value: String(ward.code),
        label: ward.name,
        keywords: ward.name,
      })),
    [wards.data]
  );

  // Tự khớp lại wardCode theo tên phường từ sổ địa chỉ khi danh sách phường của tỉnh vừa tải xong
  const matchedWard = useMemo(() => {
    if (!pendingWardMatch || !wards.data || wards.data.length === 0) return null;
    const needle = foldVietnameseText(pendingWardMatch);
    return (
      wards.data.find((w) => foldVietnameseText(w.name) === needle) ??
      wards.data.find((w) => foldVietnameseText(w.name).includes(needle) || needle.includes(foldVietnameseText(w.name))) ??
      null
    );
  }, [pendingWardMatch, wards.data]);

  const effectiveWardCode = wardCode || (matchedWard ? String(matchedWard.code) : "");
  const displayedVoucher = voucherCode !== undefined ? voucherCode : (savedVoucherCode ?? "");
  const effectiveVoucherOpen = showVoucher || Boolean(displayedVoucher) || Boolean(errors.voucherCode);
  const effectiveNotesOpen = showNotes || Boolean(notes);

  const handleRemoveVoucher = () => {
    setValue("voucherCode", "", { shouldValidate: false });
    clearErrors("voucherCode");
    onClearSavedVoucher?.();
    setShowVoucher(false);
  };

  const handleRemoveNotes = () => {
    setValue("notes", "", { shouldValidate: false });
    setShowNotes(false);
  };

  const errorOf = (key: keyof ShippingFormInput) =>
    errors[key] ? notify.translateError(errors[key]?.message) : undefined;

  const handleSelectFulfillment = (mode: "delivery" | "pickup") => {
    if (mode === "delivery") {
      setValue("pickupLocationId", "");
      return;
    }
    const primary = pickupLocations[0];
    if (primary) setValue("pickupLocationId", primary.id);
  };

  const handleApplySavedAddress = (addr: CheckoutSavedAddress) => {
    setSelectedAddressId(addr.id);
    setValue("pickupLocationId", "");
    setValue("fullName", addr.receiverName, { shouldValidate: true });
    setValue("phone", addr.receiverPhone, { shouldValidate: true });
    setValue("address", addr.addressLine, { shouldValidate: true });

    const matchedProvince = VIETNAM_PROVINCES.find((p) => {
      if (addr.provinceCode && p.code === addr.provinceCode) return true;
      if (!addr.provinceName) return false;
      const needle = foldVietnameseText(addr.provinceName);
      return (
        foldVietnameseText(p.name) === needle ||
        foldVietnameseText(p.fullName) === needle ||
        foldVietnameseText(p.fullName).includes(needle) ||
        needle.includes(foldVietnameseText(p.name))
      );
    });

    if (matchedProvince) {
      setValue("provinceCode", matchedProvince.code);
      setValue("province", matchedProvince.name, { shouldValidate: true });
      setValue("wardCode", "");
      setValue("ward", addr.wardName ?? "", { shouldValidate: Boolean(addr.wardName) });
      setPendingWardMatch(addr.wardName ?? null);
    } else {
      setValue("provinceCode", "");
      setValue("province", "");
      setValue("wardCode", "");
      setValue("ward", addr.wardName ?? "");
      setPendingWardMatch(null);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        if (!wardCode && matchedWard) {
          setValue("wardCode", String(matchedWard.code));
          setValue("ward", matchedWard.name);
        }
        return onSubmit(event);
      }}
      noValidate
    >
      <CheckoutStepCard
        actions={
          <>
            <ActionLink href="/cart" variant="cancel" size="md" icon={<ArrowLeft />}>
              {t("backToCart")}
            </ActionLink>
            <ActionButton
              type="submit"
              variant="confirm"
              size="md"
              icon={<ArrowRight />}
              iconPosition="end"
              loading={isQuoting}
              disabled={deliveryPaused || loadingWards}
            >
              {t("actions.toPayment")}
            </ActionButton>
          </>
        }
      >
        <fieldset disabled={isQuoting} className="space-y-6">
          {/* Sổ địa chỉ đã lưu (chỉ hiện với khách đã đăng nhập có địa chỉ) */}
          {savedAddresses.length > 0 ? (
            <div>
              <p className="mb-2.5 text-xs font-medium text-(--text-light)">{t("shipping.savedAddresses")}</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {savedAddresses.slice(0, 4).map((addr) => {
                  const active = selectedAddressId === addr.id && !pickupId;
                  const line = [addr.addressLine, addr.wardName, addr.provinceName].filter(Boolean).join(", ");
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => handleApplySavedAddress(addr)}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-[3px] border px-3 py-2.5 text-left transition-colors",
                        active
                          ? "border-(--primary-color) bg-(--primary-color)/5"
                          : "border-(--border) bg-(--bg-main)/45 hover:border-(--primary-color)/45"
                      )}
                    >
                      <MapPin
                        size={14}
                        strokeWidth={1.7}
                        className={cn("mt-0.5 shrink-0", active ? "text-(--primary-ink)" : "text-(--text-light)")}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-(--text-main)">
                          <span className="truncate">{addr.label || addr.receiverName}</span>
                          {addr.isDefault ? (
                            <span className="shrink-0 rounded-[2px] bg-(--primary-color)/10 px-1.5 py-0.5 text-[10px] font-medium text-(--primary-ink)">
                              {t("shipping.defaultBadge")}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-(--text-light)">
                          {addr.receiverPhone} · {line}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Nhóm 1: Thông tin người nhận */}
          <div>
            <h2 className={cn(GROUP_TITLE_CLASS, "mb-3.5")}>{t("shipping.receiverGroup")}</h2>
            <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-x-4">
              <TextField
                required
                appearance="outline"
                size="md"
                label={t("shipping.fullName")}
                labelClassName={FIELD_LABEL_CLASS}
                fieldClassName={FIELD_BOX_CLASS}
                inputClassName={FIELD_INPUT_CLASS}
                placeholder={t("shipping.fullNamePlaceholder")}
                autoComplete="name"
                error={errorOf("fullName")}
                shakeKey={submitCount}
                {...register("fullName")}
              />
              <TextField
                required
                appearance="outline"
                size="md"
                type="tel"
                mask="phone"
                label={t("shipping.phone")}
                labelClassName={FIELD_LABEL_CLASS}
                fieldClassName={FIELD_BOX_CLASS}
                inputClassName={FIELD_INPUT_CLASS}
                placeholder={t("shipping.phonePlaceholder")}
                autoComplete="tel"
                inputMode="numeric"
                error={errorOf("phone")}
                shakeKey={submitCount}
                {...register("phone")}
              />
              <TextField
                required
                appearance="outline"
                size="md"
                type="email"
                label={t("shipping.email")}
                labelClassName={FIELD_LABEL_CLASS}
                fieldClassName={FIELD_BOX_CLASS}
                inputClassName={FIELD_INPUT_CLASS}
                placeholder={t("shipping.emailPlaceholder")}
                autoComplete="email"
                error={errorOf("email")}
                shakeKey={submitCount}
                className="sm:col-span-2"
                {...register("email")}
              />
            </div>
          </div>

          {/* Đường kẻ tách nhóm rõ ràng (không dùng border trên fieldset) */}
          <div className="border-t border-(--border) pt-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
              <h2 className={GROUP_TITLE_CLASS}>{t("shipping.addressGroup")}</h2>

              {hasPickupOption ? (
                <div
                  role="radiogroup"
                  aria-label={t("shipping.fulfillment")}
                  className="inline-grid grid-cols-2 rounded-[3px] border border-(--border) bg-(--bg-main) p-0.5"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!pickupId}
                    onClick={() => handleSelectFulfillment("delivery")}
                    className={cn(
                      "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors",
                      !pickupId
                        ? "bg-(--bg-card) font-semibold text-(--primary-ink) shadow-xs"
                        : "text-(--text-light) hover:text-(--text-main)"
                    )}
                  >
                    <Truck size={13} strokeWidth={1.7} />
                    <span>{t("shipping.delivery")}</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={Boolean(pickupId)}
                    onClick={() => handleSelectFulfillment("pickup")}
                    className={cn(
                      "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors",
                      pickupId
                        ? "bg-(--bg-card) font-semibold text-(--primary-ink) shadow-xs"
                        : "text-(--text-light) hover:text-(--text-main)"
                    )}
                  >
                    <Store size={13} strokeWidth={1.7} />
                    <span>{t("shipping.pickup")}</span>
                  </button>
                </div>
              ) : null}
            </div>

            {deliveryPaused ? (
              <p
                role="status"
                className="mb-3.5 border-l-2 border-(--primary-color) bg-(--bg-secondary)/70 px-3.5 py-2 text-xs leading-5 text-(--primary-ink)"
              >
                {config?.delivery.pause?.message || t("shipping.paused")}
              </p>
            ) : null}

            {pickupId ? (
              <div className="space-y-2.5">
                {pickupLocations.map((location) => {
                  const active = pickupId === location.id;
                  const locName = localizedSetting(location.nameVi, location.nameEn, locale);
                  const locAddr = localizedSetting(location.addressVi, location.addressEn, locale);
                  return (
                    <button
                      key={location.id}
                      type="button"
                      onClick={() => setValue("pickupLocationId", location.id)}
                      className={cn(
                        "flex w-full cursor-pointer items-start justify-between gap-3 rounded-[3px] border p-3.5 text-left transition-colors",
                        active
                          ? "border-(--primary-color) bg-(--primary-color)/5"
                          : "border-(--border) bg-(--bg-main)/45 hover:border-(--primary-color)/40"
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-(--text-main)">{locName || locAddr}</span>
                        {locName && locAddr ? (
                          <span className="mt-0.5 block text-xs text-(--text-light)">{locAddr}</span>
                        ) : null}
                      </span>
                      {active ? <Check size={16} className="mt-0.5 shrink-0 text-(--primary-ink)" /> : null}
                    </button>
                  );
                })}
                {config?.pickup.note ? (
                  <p className="text-xs leading-5 text-(--text-light)">{config.pickup.note}</p>
                ) : null}
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-x-4">
                <SearchSelectField
                  required
                  size="md"
                  label={t("shipping.province")}
                  labelClassName={FIELD_LABEL_CLASS}
                  triggerClassName={FIELD_BOX_CLASS}
                  placeholder={t("shipping.provinceSelect")}
                  searchPlaceholder={t("shipping.provinceSearch")}
                  emptyText={t("shipping.noAreaMatch")}
                  options={provinceOptions}
                  value={provinceCode}
                  error={errorOf("province")}
                  onValueChange={(nextCode) => {
                    const province = VIETNAM_PROVINCES.find((option) => option.code === nextCode);
                    setSelectedAddressId(null);
                    setPendingWardMatch(null);
                    setValue("provinceCode", province?.code ?? "");
                    setValue("province", province?.name ?? "", { shouldValidate: true });
                    setValue("wardCode", "");
                    setValue("ward", "");
                  }}
                />

                {wards.isError && !wards.data ? (
                  <TextField
                    required
                    appearance="outline"
                    size="md"
                    label={t("shipping.ward")}
                    labelClassName={FIELD_LABEL_CLASS}
                    fieldClassName={FIELD_BOX_CLASS}
                    inputClassName={FIELD_INPUT_CLASS}
                    placeholder={t("shipping.wardPlaceholder")}
                    helperText={t("shipping.wardManual")}
                    error={errorOf("ward")}
                    shakeKey={submitCount}
                    {...register("ward")}
                  />
                ) : (
                  <SearchSelectField
                    required
                    size="md"
                    label={t("shipping.ward")}
                    labelClassName={FIELD_LABEL_CLASS}
                    triggerClassName={FIELD_BOX_CLASS}
                    placeholder={
                      loadingWards
                        ? t("shipping.wardLoading")
                        : !provinceCode
                          ? t("shipping.wardChooseProvinceFirst")
                          : t("shipping.wardSelect")
                    }
                    searchPlaceholder={t("shipping.wardSearch")}
                    emptyText={t("shipping.noAreaMatch")}
                    options={wardOptions}
                    value={effectiveWardCode}
                    loading={loadingWards}
                    disabled={!provinceCode}
                    error={errorOf("ward")}
                    helperText={
                      !effectiveWardCode && wardName && !loadingWards
                        ? t("shipping.wardSavedHint", { ward: wardName })
                        : undefined
                    }
                    onValueChange={(nextCode) => {
                      const ward = wards.data?.find((option) => String(option.code) === nextCode);
                      setPendingWardMatch(null);
                      setValue("wardCode", ward ? String(ward.code) : "");
                      setValue("ward", ward?.name ?? "", { shouldValidate: true });
                    }}
                  />
                )}

                <TextField
                  required
                  appearance="outline"
                  size="md"
                  label={t("shipping.address")}
                  labelClassName={FIELD_LABEL_CLASS}
                  fieldClassName={FIELD_BOX_CLASS}
                  inputClassName={FIELD_INPUT_CLASS}
                  placeholder={t("shipping.addressPlaceholder")}
                  autoComplete="street-address"
                  error={errorOf("address")}
                  shakeKey={submitCount}
                  className="sm:col-span-2"
                  {...register("address")}
                />
              </div>
            )}
          </div>

          {/* Tùy chọn mở rộng: 1 hàng gọn trên desktop, nút Xóa nhất quán ở góc phải trên để gỡ sạch 1 chạm */}
          <div className="border-t border-(--border) pt-4">
            {!effectiveVoucherOpen && !effectiveNotesOpen ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <button
                  type="button"
                  onClick={() => setShowVoucher(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-(--text-light) transition-colors hover:text-(--primary-ink)"
                >
                  <Tag size={13} strokeWidth={1.7} />
                  <span>{t("shipping.addVoucher")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNotes(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-(--text-light) transition-colors hover:text-(--primary-ink)"
                >
                  <Plus size={13} strokeWidth={1.8} />
                  <span>{t("shipping.addNotes")}</span>
                </button>
              </div>
            ) : (
              <div className="grid items-start gap-3.5 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:gap-x-4">
                {effectiveVoucherOpen ? (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label htmlFor="checkout-voucher-code" className={FIELD_LABEL_CLASS}>
                        {t("shipping.voucherCode")}
                      </label>
                      <button
                        type="button"
                        onClick={handleRemoveVoucher}
                        className="cursor-pointer text-xs font-medium text-(--text-light) transition-colors hover:text-(--destructive)"
                      >
                        {t("shipping.removeField")}
                      </button>
                    </div>
                    <TextField
                      id="checkout-voucher-code"
                      appearance="outline"
                      size="md"
                      fieldClassName="rounded-[3px]"
                      inputClassName="text-sm uppercase tracking-[1px] placeholder:text-[13px] placeholder:normal-case placeholder:tracking-normal"
                      placeholder={t("shipping.voucherPlaceholder")}
                      value={displayedVoucher}
                      maxLength={30}
                      error={errorOf("voucherCode")}
                      onChange={(event) => setValue("voucherCode", event.target.value)}
                    />
                  </div>
                ) : (
                  <div className="flex items-end sm:pt-[26px]">
                    <button
                      type="button"
                      onClick={() => setShowVoucher(true)}
                      className="inline-flex h-10 cursor-pointer items-center gap-1.5 text-xs font-medium text-(--text-light) transition-colors hover:text-(--primary-ink)"
                    >
                      <Tag size={13} strokeWidth={1.7} />
                      <span>{t("shipping.addVoucher")}</span>
                    </button>
                  </div>
                )}

                {effectiveNotesOpen ? (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label htmlFor="checkout-order-notes" className={FIELD_LABEL_CLASS}>
                        {t("shipping.notes")}
                      </label>
                      <button
                        type="button"
                        onClick={handleRemoveNotes}
                        className="cursor-pointer text-xs font-medium text-(--text-light) transition-colors hover:text-(--destructive)"
                      >
                        {t("shipping.removeField")}
                      </button>
                    </div>
                    <TextAreaField
                      id="checkout-order-notes"
                      appearance="outline"
                      placeholder={t("shipping.notesPlaceholder")}
                      textareaClassName="min-h-10 rounded-[3px] py-2 text-sm leading-[22px] placeholder:text-[13px]"
                      rows={1}
                      autoResize
                      maxLength={ORDER_NOTES_MAX_LENGTH}
                      showCount={Boolean(notes)}
                      {...register("notes")}
                    />
                  </div>
                ) : (
                  <div className="flex items-end sm:pt-[26px]">
                    <button
                      type="button"
                      onClick={() => setShowNotes(true)}
                      className="inline-flex h-10 cursor-pointer items-center gap-1.5 text-xs font-medium text-(--text-light) transition-colors hover:text-(--primary-ink)"
                    >
                      <Plus size={13} strokeWidth={1.8} />
                      <span>{t("shipping.addNotes")}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </fieldset>
      </CheckoutStepCard>
    </form>
  );
}
export default CheckoutShippingForm;

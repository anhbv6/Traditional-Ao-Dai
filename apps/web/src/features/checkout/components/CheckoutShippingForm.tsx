"use client";

import React from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { VIETNAM_PROVINCES, type PublicShippingPayment } from "@repo/shared/shipping-payment";
import { localizedSetting } from "@repo/shared/storefront-settings";
import { ActionButton } from "@/components/shared/ActionButton";
import { ActionLink } from "@/components/shared/ActionLink";
import { TextField } from "@/components/shared/TextField";
import { TextAreaField } from "@/components/shared/TextAreaField";
import { useNotify } from "@/hooks/useNotify";
import { getCheckoutWards } from "../api/checkout.api";
import { ORDER_NOTES_MAX_LENGTH } from "../validations/checkout.validation";
import { type ShippingData, type ShippingFormInput } from "../types/checkout.types";
import { CheckoutStepCard } from "./CheckoutStepCard";

/** Nhãn nhóm ô nhập: chữ nhỏ đỏ đô + vạch mảnh kéo hết hàng để tách nhóm rõ ràng */
const LEGEND_CLASS =
  "mb-4 flex w-full items-center gap-3 text-[11px] font-semibold uppercase tracking-[2.5px] text-[var(--primary-ink)] after:h-px after:flex-1 after:bg-[var(--border)] after:content-['']";

interface CheckoutShippingFormProps {
  form: UseFormReturn<ShippingFormInput, unknown, ShippingData>;
  onSubmit: (event?: React.BaseSyntheticEvent) => Promise<void>;
  config?: PublicShippingPayment;
  isQuoting: boolean;
  savedVoucherCode?: string;
}

const SELECT_CLASS = "mt-2 min-h-11 w-full border-b border-(--border) bg-(--bg-card) px-2 text-sm text-(--text-main) focus-visible:outline-2 focus-visible:outline-(--ring)";

/**
 * Bước 1 — thông tin giao hàng (React Hook Form + TextField dùng chung, kiểu gạch chân như trang Liên hệ):
 * nhóm "Người nhận" (tên, SĐT có mask, email) → nhóm "Địa chỉ" (tỉnh / quận / phường, địa chỉ chi tiết) → ghi chú.
 * Lỗi là mã KEY, dịch qua `useNotify().translateError`; bấm tiếp tục khi còn lỗi thì ô lỗi rung nhẹ.
 */
export function CheckoutShippingForm({ form, onSubmit, config, isQuoting, savedVoucherCode }: CheckoutShippingFormProps) {
  const t = useTranslations("CheckoutPage");
  const locale = useLocale();
  const notify = useNotify();
  const {
    register,
    control,
    setValue,
    formState: { errors, submitCount },
  } = form;
  const [pickupId, provinceCode, wardCode] = useWatch({ control, name: ["pickupLocationId", "provinceCode", "wardCode"] });
  const voucherCode = useWatch({ control, name: "voucherCode" });
  const wards = useQuery({
    queryKey: ["checkout", "wards", provinceCode],
    queryFn: ({ signal }) => getCheckoutWards(provinceCode, signal),
    enabled: !pickupId && Boolean(provinceCode),
    staleTime: 60 * 60 * 1000,
  });
  const deliveryPaused = Boolean(config?.delivery.paused && !pickupId);
  const loadingWards = Boolean(provinceCode && !pickupId && wards.isPending);

  const errorOf = (key: keyof ShippingFormInput) => (errors[key] ? notify.translateError(errors[key]?.message) : undefined);

  return (
    <form onSubmit={onSubmit} noValidate>
      <CheckoutStepCard
        title={t("shipping.title")}
        description={t("shipping.description")}
        actions={
          <>
            <ActionLink href="/cart" variant="cancel" size="md" icon={<ArrowLeft />}>
              {t("backToCart")}
            </ActionLink>
            <ActionButton type="submit" variant="confirm" size="md" icon={<ArrowRight />} iconPosition="end" loading={isQuoting} disabled={deliveryPaused || loadingWards}>
              {t("actions.toPayment")}
            </ActionButton>
          </>
        }
      >
        <fieldset disabled={isQuoting}>
          <legend className={LEGEND_CLASS}>{t("shipping.receiverGroup")}</legend>
          <div className="grid gap-6 sm:grid-cols-2 sm:gap-x-6">
            <TextField
              required
              label={t("shipping.fullName")}
              placeholder={t("shipping.fullNamePlaceholder")}
              autoComplete="name"
              error={errorOf("fullName")}
              shakeKey={submitCount}
              {...register("fullName")}
            />
            <TextField
              required
              type="tel"
              mask="phone"
              label={t("shipping.phone")}
              placeholder={t("shipping.phonePlaceholder")}
              autoComplete="tel"
              inputMode="numeric"
              error={errorOf("phone")}
              shakeKey={submitCount}
              {...register("phone")}
            />
            <TextField
              required
              type="email"
              label={t("shipping.email")}
              placeholder={t("shipping.emailPlaceholder")}
              autoComplete="email"
              helperText={errors.email ? undefined : t("shipping.emailHint")}
              error={errorOf("email")}
              shakeKey={submitCount}
              className="sm:col-span-2"
              {...register("email")}
            />
          </div>
        </fieldset>

        <fieldset disabled={isQuoting} className="mt-8">
          <legend className={LEGEND_CLASS}>{t("shipping.addressGroup")}</legend>
          {config?.pickup.enabled && (
            <label className="mb-6 block text-sm font-medium">
              {t("shipping.fulfillment")}
              <select className={SELECT_CLASS} {...register("pickupLocationId")}>
                <option value="">{t("shipping.delivery")}</option>
                {config.pickup.locations.map((location) => (
                  <option value={location.id} key={location.id}>
                    {t("shipping.pickup")} · {localizedSetting(location.nameVi, location.nameEn, locale) || localizedSetting(location.addressVi, location.addressEn, locale)}
                  </option>
                ))}
              </select>
              {pickupId && config.pickup.note && <span className="mt-2 block text-xs font-normal text-(--text-light)">{config.pickup.note}</span>}
            </label>
          )}
          {deliveryPaused && <p role="status" className="mb-4 text-sm text-(--primary-ink)">{config?.delivery.pause?.message || t("shipping.paused")}</p>}
          {!pickupId && <div className="grid gap-6 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              {t("shipping.province")}
              <select
                required
                aria-invalid={Boolean(errors.province)}
                className={SELECT_CLASS}
                value={provinceCode}
                onChange={(event) => {
                  const province = VIETNAM_PROVINCES.find((option) => option.code === event.target.value);
                  setValue("provinceCode", province?.code ?? "");
                  setValue("province", province?.name ?? "", { shouldValidate: true });
                  setValue("wardCode", "");
                  setValue("ward", "");
                }}
              >
                <option value="">{t("shipping.provincePlaceholder")}</option>
                {VIETNAM_PROVINCES.map((province) => <option value={province.code} key={province.code}>{province.name}</option>)}
              </select>
              {errors.province && <span className="mt-1 block text-xs text-(--danger)">{errorOf("province")}</span>}
            </label>
            {wards.isError && !wards.data ? (
              <TextField
                required label={t("shipping.ward")} placeholder={t("shipping.wardPlaceholder")}
                helperText={t("shipping.wardManual")} error={errorOf("ward")} shakeKey={submitCount}
                {...register("ward")}
              />
            ) : (
              <label className="block text-sm font-medium">
                {t("shipping.ward")}
                <select
                  required disabled={!provinceCode || loadingWards} aria-invalid={Boolean(errors.ward)}
                  className={SELECT_CLASS} value={wardCode}
                  onChange={(event) => {
                    const ward = wards.data?.find((option) => option.code === Number(event.target.value));
                    setValue("wardCode", ward ? String(ward.code) : "");
                    setValue("ward", ward?.name ?? "", { shouldValidate: true });
                  }}
                >
                  <option value="">{loadingWards ? t("shipping.wardLoading") : t("shipping.wardPlaceholder")}</option>
                  {wards.data?.map((ward) => <option value={ward.code} key={ward.code}>{ward.name}</option>)}
                </select>
                {errors.ward && <span className="mt-1 block text-xs text-(--danger)">{errorOf("ward")}</span>}
              </label>
            )}
            <TextField
              required
              label={t("shipping.address")}
              placeholder={t("shipping.addressPlaceholder")}
              autoComplete="street-address"
              error={errorOf("address")}
              shakeKey={submitCount}
              className="sm:col-span-2"
              {...register("address")}
            />
          </div>}
        </fieldset>

        <TextField
          label={t("shipping.voucherCode")}
          className="mt-8"
          disabled={isQuoting}
          value={voucherCode ?? savedVoucherCode ?? ""}
          maxLength={30}
          error={errorOf("voucherCode")}
          onChange={(event) => setValue("voucherCode", event.target.value)}
        />
        <TextAreaField
          className="mt-8"
          disabled={isQuoting}
          label={t("shipping.notes")}
          placeholder={t("shipping.notesPlaceholder")}
          rows={2}
          autoResize
          maxLength={ORDER_NOTES_MAX_LENGTH}
          showCount
          {...register("notes")}
        />
      </CheckoutStepCard>
    </form>
  );
}
export default CheckoutShippingForm;

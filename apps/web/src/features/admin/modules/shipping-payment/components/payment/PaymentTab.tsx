"use client";

import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Banknote, ChevronDown, CreditCard, Globe, Landmark, Lock, PiggyBank, QrCode, RefreshCw, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { DEPOSIT_PERCENT_MAX, DEPOSIT_PERCENT_MIN, buildTransferContent, type PaymentMethod } from "@repo/shared/orders";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminCheckbox,
  AdminField,
  AdminFilterSelect,
  AdminSegmentedControl,
  AdminTextField,
  AdminTooltip,
} from "@/features/admin/core/ui";
import { refreshVietQrBanksAction } from "../../actions/settings.actions";
import { type InternationalPaymentConfig, type ShippingPaymentData, type ShippingPaymentSettings } from "../../types/shippingPayment.types";
import {
  ACCOUNT_NUMBER_REGEX,
  SWIFT_REGEX,
  buildPaypalQrUrl,
  buildVietQrUrl,
  normalizeAccountName,
  normalizeAccountNumber,
  normalizeSwiftCode,
  resolvePaypalMeUrl,
} from "../../utils/shippingRules";
import { AdminSearchSelect, formatDigits, parseDigits } from "../shared/SettingsParts";

type Update = (change: (settings: ShippingPaymentSettings) => ShippingPaymentSettings) => void;

const METHOD_ICON: Record<PaymentMethod, typeof Banknote> = { COD: Banknote, BANK_TRANSFER: QrCode, DEPOSIT: PiggyBank };
/** Mã đơn mẫu cho phần xem trước nội dung chuyển khoản */
const SAMPLE_ORDER_CODE = "TC-2611-7KQM";

/**
 * Tab Thanh toán: phương thức (bật / tắt, thứ tự hiện ở trang thanh toán, quy tắc riêng của từng phương thức ngay dưới nó),
 * tài khoản nhận chuyển khoản kèm xem trước đúng thông tin khách thấy, hạn thanh toán.
 */
export function PaymentTab({
  data,
  settings,
  update,
  section,
}: {
  section: "methods" | "bank" | "international";
  data: ShippingPaymentData;
  settings: ShippingPaymentSettings;
  update: Update;
}) {
  const t = useTranslations("AdminPage.shippingPayment");
  const locale = useLocale() as Locale;
  const notify = useNotify();
  const detailsId = useId();
  const [expandedMethod, setExpandedMethod] = useState<PaymentMethod | null>(null);
  const [overrideBanks, setOverrideBanks] = useState<ShippingPaymentData["banks"] | null>(null);
  const [banksFailed, setBanksFailed] = useState(data.banksLoadFailed);
  const banks = overrideBanks ?? data.banks;
  const { cod, deposit, bank, deadline } = settings;

  const reloadBanks = useMutation({
    mutationFn: () => refreshVietQrBanksAction(),
    onSuccess: (res) => {
      if (!res.success) {
        setBanksFailed(true);
        notify.error(res.error, "BANKS_LOAD_FAILED");
        return;
      }
      setOverrideBanks(res.data);
      setBanksFailed(false);
    },
    onError: () => {
      setBanksFailed(true);
      notify.error("BANKS_LOAD_FAILED");
    },
  });

  const setMethod = (method: PaymentMethod, change: Partial<ShippingPaymentSettings["methods"][number]>) =>
    update((s) => ({ ...s, methods: s.methods.map((item) => (item.method === method ? { ...item, ...change } : item)) }));
  const move = (index: number, delta: number) =>
    update((s) => {
      const methods = [...s.methods];
      const [item] = methods.splice(index, 1);
      methods.splice(index + delta, 0, item!);
      return { ...s, methods };
    });
  const setCod = (change: Partial<typeof cod>) => update((s) => ({ ...s, cod: { ...s.cod, ...change } }));
  const setDeposit = (change: Partial<typeof deposit>) => update((s) => ({ ...s, deposit: { ...s.deposit, ...change } }));
  const setBank = (change: Partial<typeof bank>) => update((s) => ({ ...s, bank: { ...s.bank, ...change } }));
  const setInternational = (change: (current: InternationalPaymentConfig) => InternationalPaymentConfig) =>
    update((s) => ({ ...s, bank: { ...s.bank, international: change(s.bank.international) } }));
  const setDeadline = (change: Partial<typeof deadline>) => update((s) => ({ ...s, deadline: { ...s.deadline, ...change } }));

  const depositInvalid = deposit.percent < DEPOSIT_PERCENT_MIN || deposit.percent > DEPOSIT_PERCENT_MAX;
  const usesBank = settings.methods.some((item) => item.enabled && item.method !== "COD");

  /** Quy tắc riêng hiện ngay dưới phương thức khi bật */
  const methodRules = (method: PaymentMethod) => {
    if (method === "COD")
      return (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminTextField
              label={t("methods.cod.max")}
              hint={t("methods.cod.maxHint")}
              mask="currency"
              suffix="₫"
              inputMode="numeric"
              value={formatDigits(cod.maxOrderValue)}
              onValueChange={(next) => setCod({ maxOrderValue: parseDigits(next) })}
              placeholder={t("noLimit")}
              inputClassName="font-mono tabular-nums"
            />
            <AdminField label={t("methods.cod.verified")} hint={t("methods.cod.verifiedHint")}>
              <label className="flex h-10 cursor-pointer items-center gap-2.5 select-none">
                <AdminCheckbox checked={cod.verifiedPhoneOnly} onChange={(verifiedPhoneOnly) => setCod({ verifiedPhoneOnly })} label={t("methods.cod.verified")} />
                <span className="text-sm text-[#52525B]">{cod.verifiedPhoneOnly ? t("on") : t("off")}</span>
              </label>
            </AdminField>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-[#71717A]">
            <Lock size={12} aria-hidden /> {t("methods.cod.tailoredLocked")}
          </p>
        </div>
      );
    if (method === "DEPOSIT")
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminField
            label={t("methods.deposit.percent")}
            hint={t("methods.deposit.percentHint", { min: DEPOSIT_PERCENT_MIN, max: DEPOSIT_PERCENT_MAX })}
            error={depositInvalid ? t("methods.deposit.percentError", { min: DEPOSIT_PERCENT_MIN, max: DEPOSIT_PERCENT_MAX }) : undefined}
          >
            <div className="flex flex-wrap items-center gap-2">
              <AdminSegmentedControl
                value={String(deposit.percent)}
                onChange={(value) => setDeposit({ percent: Number(value) })}
                options={["30", "40", "50"].map((value) => ({ value, label: `${value}%` }))}
              />
              <div className="w-20">
                <AdminTextField
                  aria-label={t("methods.deposit.percent")}
                  value={String(deposit.percent)}
                  onValueChange={(next) => setDeposit({ percent: Number(next.replace(/\D/g, "").slice(0, 3) || 0) })}
                  inputMode="numeric"
                  suffix="%"
                  aria-invalid={depositInvalid || undefined}
                  inputClassName="font-mono tabular-nums"
                />
              </div>
            </div>
          </AdminField>
          <AdminTextField
            label={t("methods.deposit.requiredAbove")}
            hint={t("methods.deposit.requiredAboveHint")}
            mask="currency"
            suffix="₫"
            inputMode="numeric"
            value={formatDigits(deposit.requiredAbove)}
            onValueChange={(next) => setDeposit({ requiredAbove: parseDigits(next) })}
            placeholder={t("methods.deposit.never")}
            inputClassName="font-mono tabular-nums"
          />
        </div>
      );
    const hours = Array.from({ length: 999 }, (_, index) => index + 1);
    const hourOptions = [...new Set([...hours, deadline.remindAfterHours, deadline.autoCancelAfterHours])]
      .filter((value): value is number => value !== null)
      .sort((a, b) => a - b)
      .map((value) => ({ value: String(value), label: `${value} ${t("hours")}` }));
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <AdminField label={t("methods.transfer.remind")} hint={t("methods.transfer.remindHint")}>
          <AdminFilterSelect
            value={String(deadline.remindAfterHours)}
            options={hourOptions}
            onChange={(value) => setDeadline({ remindAfterHours: Number(value) })}
            maxVisibleOptions={7}
            className="h-10 w-full"
          />
        </AdminField>
        <AdminField label={t("methods.transfer.autoCancel")} hint={t("methods.transfer.autoCancelHint")}>
          <AdminFilterSelect
            value={deadline.autoCancelAfterHours === null ? "never" : String(deadline.autoCancelAfterHours)}
            options={[{ value: "never", label: t("methods.transfer.never") }, ...hourOptions]}
            onChange={(value) => setDeadline({ autoCancelAfterHours: value === "never" ? null : Number(value) })}
            maxVisibleOptions={7}
            className="h-10 w-full"
          />
        </AdminField>
      </div>
    );
  };

  const transferContent = buildTransferContent(SAMPLE_ORDER_CODE);
  const vietQrUrl = buildVietQrUrl(bank, transferContent);
  const selectedBank = banks.find((item) => item.bin === bank.bankBin) ?? null;
  const { swift, paypal } = bank.international;
  const paypalMeUrl = paypal.enabled ? resolvePaypalMeUrl(paypal.account) : null;
  const paypalQrUrl = paypal.enabled ? buildPaypalQrUrl(paypal.account) : null;
  const hasInternationalEnabled = swift.enabled || paypal.enabled;
  const swiftInvalid = swift.enabled && !SWIFT_REGEX.test(swift.swiftCode.trim());
  const paypalInvalid = paypal.enabled && !paypal.account.trim();
  const handleSelectBank = (bankBin: string) => {
    const prevBank = banks.find((item) => item.bin === bank.bankBin);
    const nextBank = banks.find((item) => item.bin === bankBin);
    update((s) => {
      const currentSwift = s.bank.international.swift.swiftCode.trim();
      const shouldAutoFillSwift = !currentSwift || (prevBank?.swiftCode && currentSwift === prevBank.swiftCode);
      return {
        ...s,
        bank: {
          ...s.bank,
          bankBin,
          bankName: nextBank?.name ?? s.bank.bankName,
          international: {
            ...s.bank.international,
            swift: {
              ...s.bank.international.swift,
              swiftCode: shouldAutoFillSwift && nextBank?.swiftCode ? nextBank.swiftCode : s.bank.international.swift.swiftCode,
            },
          },
        },
      };
    });
  };

  return (
    <div className="space-y-5">
      {section === "methods" && (
        <ol className="space-y-2.5">
          {settings.methods.map((item, index) => {
            const Icon = METHOD_ICON[item.method];
            const isExpanded = item.enabled && expandedMethod === item.method;
            const panelId = `${detailsId}-${item.method}`;
            return (
              <li
                key={item.method}
                className={cn(
                  "overflow-hidden rounded-xl border transition-colors",
                  item.enabled ? "border-[#E4E4E7] bg-white" : "border-[#E4E4E7] bg-[#FAFAFA]/70"
                )}
              >
                <div className="flex items-center gap-2 px-3.5 py-3">
                  <button
                    type="button"
                    disabled={!item.enabled}
                    aria-expanded={isExpanded}
                    aria-controls={panelId}
                    onClick={() => item.enabled && setExpandedMethod(isExpanded ? null : item.method)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left outline-none disabled:cursor-default"
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full border",
                        item.enabled
                          ? "border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B]"
                          : "border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]"
                      )}
                    >
                      <Icon size={16} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("flex items-center gap-2 text-sm font-medium", item.enabled ? "text-[#09090B]" : "text-[#71717A]")}>
                        <span className="font-mono text-2xs text-[#A1A1AA]">{index + 1}</span>
                        <span className="truncate">{t(`methods.name.${item.method}`)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-[#71717A]">
                        {item.method === "DEPOSIT"
                          ? t("methods.summary.DEPOSIT", { percent: deposit.percent })
                          : item.method === "COD"
                            ? cod.maxOrderValue
                              ? t("methods.summary.CODLimited", { amount: formatVnd(cod.maxOrderValue, locale) })
                              : t("methods.summary.COD")
                            : t("methods.summary.BANK_TRANSFER")}
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <div className="hidden items-center sm:flex">
                      <AdminTooltip content={t("methods.up")}>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                          aria-label={t("methods.up")}
                          className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                        >
                          <ArrowUp size={14} />
                        </button>
                      </AdminTooltip>
                      <AdminTooltip content={t("methods.down")}>
                        <button
                          type="button"
                          disabled={index === settings.methods.length - 1}
                          onClick={() => move(index, 1)}
                          aria-label={t("methods.down")}
                          className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                        >
                          <ArrowDown size={14} />
                        </button>
                      </AdminTooltip>
                    </div>

                    <div className="mx-1 h-4 w-px bg-[#E4E4E7] hidden sm:block" aria-hidden />

                    <AdminCheckbox
                      checked={item.enabled}
                      onChange={(enabled) => {
                        setMethod(item.method, { enabled });
                        if (!enabled && expandedMethod === item.method) setExpandedMethod(null);
                      }}
                      label={t(`methods.name.${item.method}`)}
                    />

                    {item.enabled && (
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-controls={panelId}
                        onClick={() => setExpandedMethod(isExpanded ? null : item.method)}
                        className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "ml-0.5 size-7")}
                      >
                        <ChevronDown size={15} className={cn("text-[#71717A] transition-transform", isExpanded && "rotate-180")} aria-hidden />
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div id={panelId} className="space-y-3.5 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-4 py-3.5">
                    <AdminTextField
                      label={t("methods.customerNote")}
                      hint={t("methods.customerNoteHint")}
                      value={item.customerNote}
                      onValueChange={(customerNote) => setMethod(item.method, { customerNote })}
                      maxLength={120}
                      placeholder={t("methods.customerNotePlaceholder")}
                    />
                    {methodRules(item.method)}
                  </div>
                )}
              </li>
            );
          })}

          {/* Cổng thanh toán: chưa tích hợp */}
          <li className="flex items-center gap-3 rounded-xl border border-dashed border-[#E4E4E7] bg-[#FAFAFA]/50 px-3.5 py-3 opacity-70">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]">
              <Wallet size={16} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#52525B]">{t("methods.gateway")}</p>
              <p className="mt-0.5 text-xs text-[#71717A]">{t("methods.gatewayHint")}</p>
            </div>
            <span className="shrink-0 rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 text-2xs text-[#71717A]">{t("methods.notConnected")}</span>
          </li>
        </ol>
      )}

      {section === "bank" && (
        <div className="grid items-stretch gap-6 @lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Bên trái: tiêu đề và nội dung tài khoản ngân hàng */}
          <div className="min-w-0 space-y-4">
            <header className="border-b border-dashed border-[#E4E4E7] pb-3">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("configuration.bank")}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("configuration.bankDescription")}</p>
            </header>
            {!usesBank && <p className="text-xs text-[#71717A]">{t("bank.unused")}</p>}
            <div className="grid gap-4 @2xl:grid-cols-2">
                <AdminField label={t("bank.bank")}>
                  <AdminSearchSelect
                    value={bank.bankBin}
                    loading={reloadBanks.isPending}
                    disabled={reloadBanks.isPending || banks.length === 0}
                    placeholder={banksFailed ? t("bank.bankLoadFailed") : t("bank.bankPlaceholder")}
                    searchPlaceholder={t("bank.bankSearchPlaceholder")}
                    emptyText={t("bank.bankEmptySearch")}
                    onChange={handleSelectBank}
                    options={banks.map((item) => ({
                      value: item.bin,
                      label: `${item.name} (${item.code}) · ${item.bin}`,
                      sublabel: item.fullName,
                      keywords: `${item.name} ${item.code} ${item.bin} ${item.fullName} ${item.swiftCode ?? ""}`,
                      icon: item.logo ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- Logo ngân hàng lấy động từ CDN VietQR */
                        <img
                          src={item.logo}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="size-6 rounded-full border border-[#E4E4E7] bg-white object-contain p-0.5"
                        />
                      ) : (
                        <span className="grid size-6 place-items-center rounded-full border border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A]">
                          <Landmark size={13} aria-hidden />
                        </span>
                      ),
                    }))}
                    className="h-10 w-full"
                  />
                  {banksFailed && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-amber-700">
                      <span>{t("bank.bankLoadFailedHint")}</span>
                      <button
                        type="button"
                        disabled={reloadBanks.isPending}
                        onClick={() => reloadBanks.mutate()}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-medium text-[#09090B] underline hover:no-underline disabled:opacity-50"
                      >
                        <RefreshCw size={12} className={cn(reloadBanks.isPending && "animate-spin")} aria-hidden />
                        {t("bank.retryBanks")}
                      </button>
                    </div>
                  )}
                </AdminField>
                <AdminTextField
                  label={t("bank.accountNumber")}
                  hint={t("bank.accountNumberHint")}
                  value={bank.accountNumber}
                  onValueChange={(next) => setBank({ accountNumber: normalizeAccountNumber(next) })}
                  placeholder={t("bank.accountNumberPlaceholder")}
                  error={bank.accountNumber ? (!ACCOUNT_NUMBER_REGEX.test(bank.accountNumber) ? t("bank.accountNumberError") : undefined) : undefined}
                  inputClassName="font-mono tracking-wide uppercase"
                />
                <AdminField label={t("bank.branch")}>
                  <AdminSearchSelect
                    value={bank.branch}
                    clearable
                    placeholder={t("bank.branchPlaceholder")}
                    searchPlaceholder={t("sim.provinceSearch")}
                    emptyText={t("sim.noMatch")}
                    onChange={(branch) => setBank({ branch })}
                    options={data.provinces.map((province) => ({
                      value: province.name,
                      label: province.name,
                      sublabel: province.fullName !== province.name ? province.fullName : undefined,
                      keywords: `${province.name} ${province.fullName} ${province.code}`,
                    }))}
                    className="h-10 w-full"
                  />
                </AdminField>
                <AdminTextField
                  label={t("bank.accountName")}
                  hint={t("bank.accountNameHint")}
                  placeholder={t("bank.accountNamePlaceholder")}
                  value={bank.accountName}
                  onValueChange={(next) => setBank({ accountName: normalizeAccountName(next).slice(0, 50) })}
                  inputClassName="font-mono tracking-wide"
                />
              </div>
            </div>

            {/* Bên phải: xem trước mã VietQR nội địa */}
            <div className="flex min-w-0 flex-col items-center justify-center @lg:border-l @lg:border-dashed @lg:border-[#E4E4E7] @lg:pl-6">
              {vietQrUrl ? (
                <div className="flex flex-col items-center text-center">
                  {/* Dùng template qr_only để mã QR sắc nét, không bị chữ nhỏ mờ / "Số tiền: 0đ" nhúng trong ảnh */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- Ảnh VietQR động sinh từ img.vietqr.io */}
                  <img
                    src={vietQrUrl}
                    alt={t("bank.qrAlt", { bank: bank.bankName || bank.bankBin })}
                    className="size-36 object-contain"
                  />
                  <div className="mt-3 space-y-1">
                    {bank.bankName && (
                      <div className="inline-flex items-center justify-center gap-1.5 text-sm text-[#52525B]">
                        {selectedBank?.logo && (
                          /* eslint-disable-next-line @next/next/no-img-element -- Logo ngân hàng lấy động từ CDN VietQR */
                          <img
                            src={selectedBank.logo}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="size-5 rounded-full border border-[#E4E4E7] bg-white object-contain p-0.5"
                          />
                        )}
                        <span>{bank.bankName}</span>
                      </div>
                    )}
                    {bank.accountName && <p className="text-body text-[#09090B]">{bank.accountName}</p>}
                    {bank.accountNumber && (
                      <p className="font-mono text-sm tracking-wide text-[#3F3F46]">{bank.accountNumber}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D8] bg-white py-10 text-center">
                  <QrCode size={40} strokeWidth={1.25} className="text-[#A1A1AA]" aria-hidden />
                  <p className="mt-2 text-xs font-medium text-[#71717A]">{t("bank.emptyPreview")}</p>
                  <p className="mt-1 px-4 text-2xs text-[#A1A1AA]">{t("bank.emptyPreviewHint")}</p>
                </div>
              )}
            </div>
          </div>
      )}

      {section === "international" && (
        <div className="grid items-stretch gap-6 @lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Bên trái: tiêu đề và cấu hình thanh toán quốc tế */}
          <div className="min-w-0 space-y-4">
            <header className="border-b border-dashed border-[#E4E4E7] pb-3">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("international.title")}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("international.description")}</p>
            </header>
            <ol className="divide-y divide-dashed divide-[#E4E4E7] rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]/60 px-3">
              {/* 1. Chuyển khoản quốc tế (SWIFT / Wise / Remitly) */}
              <li className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border bg-white", swift.enabled ? "border-[#E4E4E7] text-[#18181B]" : "border-dashed border-[#D4D4D8] text-[#A1A1AA]")}>
                      <Landmark size={15} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#09090B]">{t("international.swift.title")}</p>
                      <p className="mt-0.5 text-xs text-[#71717A]">{t("international.swift.description")}</p>
                    </div>
                  </div>
                  <AdminCheckbox
                    checked={swift.enabled}
                    onChange={(enabled) => setInternational((cur) => ({ ...cur, swift: { ...cur.swift, enabled } }))}
                    label={t("international.swift.title")}
                    className="mt-1 shrink-0"
                  />
                </div>
                {swift.enabled && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:pl-10">
                    <AdminTextField
                      required
                      label={t("international.swift.code")}
                      hint={t("international.swift.codeHint")}
                      placeholder={t("international.swift.codePlaceholder")}
                      value={swift.swiftCode}
                      onValueChange={(next) =>
                        setInternational((cur) => ({ ...cur, swift: { ...cur.swift, swiftCode: normalizeSwiftCode(next) } }))
                      }
                      error={swiftInvalid ? t("international.swift.codeError") : undefined}
                      inputClassName="font-mono tracking-wide uppercase"
                    />
                    <AdminTextField
                      label={t("international.swift.note")}
                      hint={t("international.swift.noteHint")}
                      placeholder={t("international.swift.notePlaceholder")}
                      value={swift.note}
                      onValueChange={(note) => setInternational((cur) => ({ ...cur, swift: { ...cur.swift, note } }))}
                      maxLength={240}
                    />
                  </div>
                )}
              </li>

              {/* 2. PayPal */}
              <li className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border bg-white", paypal.enabled ? "border-[#E4E4E7] text-[#18181B]" : "border-dashed border-[#D4D4D8] text-[#A1A1AA]")}>
                      <Wallet size={15} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#09090B]">{t("international.paypal.title")}</p>
                      <p className="mt-0.5 text-xs text-[#71717A]">{t("international.paypal.description")}</p>
                    </div>
                  </div>
                  <AdminCheckbox
                    checked={paypal.enabled}
                    onChange={(enabled) => setInternational((cur) => ({ ...cur, paypal: { ...cur.paypal, enabled } }))}
                    label={t("international.paypal.title")}
                    className="mt-1 shrink-0"
                  />
                </div>
                {paypal.enabled && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:pl-10">
                    <AdminTextField
                      required
                      label={t("international.paypal.account")}
                      hint={t("international.paypal.accountHint")}
                      placeholder={t("international.paypal.accountPlaceholder")}
                      value={paypal.account}
                      onValueChange={(account) => setInternational((cur) => ({ ...cur, paypal: { ...cur.paypal, account } }))}
                      error={paypalInvalid ? t("international.paypal.accountError") : undefined}
                      maxLength={200}
                    />
                    <AdminTextField
                      label={t("international.paypal.note")}
                      placeholder={t("international.paypal.notePlaceholder")}
                      value={paypal.note}
                      onValueChange={(note) => setInternational((cur) => ({ ...cur, paypal: { ...cur.paypal, note } }))}
                      maxLength={240}
                    />
                  </div>
                )}
              </li>

              {/* 3. Thẻ quốc tế (Visa / Mastercard / Apple Pay) — chưa kết nối cổng */}
              <li className="py-3 opacity-70">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-[#D4D4D8] bg-white text-[#A1A1AA]">
                      <CreditCard size={15} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-[#52525B]">{t("international.cardGateway.title")}</p>
                        <span className="rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 text-2xs text-[#71717A]">
                          {t("methods.notConnected")}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#71717A]">{t("international.cardGateway.description")}</p>
                    </div>
                  </div>
                  <AdminCheckbox
                    checked={false}
                    disabled
                    onChange={() => undefined}
                    label={t("international.cardGateway.title")}
                    className="mt-1 shrink-0"
                  />
                </div>
              </li>
            </ol>
          </div>

          {/* Bên phải: xem trước thanh toán quốc tế */}
          <div className="flex min-w-0 flex-col items-center justify-center @lg:border-l @lg:border-dashed @lg:border-[#E4E4E7] @lg:pl-6">
            {hasInternationalEnabled ? (
              <div className="w-full space-y-4">
                {paypal.enabled && (
                  <div className="flex flex-col items-center text-center">
                    {paypalQrUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element -- Mã QR PayPal.me động sinh từ api.qrserver.com */}
                        <img
                          src={paypalQrUrl}
                          alt="PayPal QR"
                          referrerPolicy="no-referrer"
                          className="size-36 object-contain"
                        />
                        <div className="mt-3 space-y-1">
                          <p className="text-sm text-[#52525B]">{t("international.paypal.title")}</p>
                          {paypalMeUrl && (
                            <a
                              href={paypalMeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="block break-all text-sm text-[#09090B] underline decoration-[#D4D4D8] underline-offset-2 hover:decoration-[#09090B]"
                            >
                              {paypalMeUrl.replace(/^https?:\/\//, "")}
                            </a>
                          )}
                          {paypal.note && <p className="text-xs leading-relaxed text-[#71717A]">{paypal.note}</p>}
                        </div>
                      </>
                    ) : (
                      <div className="w-full py-2 text-center">
                        <p className="text-sm text-[#52525B]">{t("international.paypal.title")}</p>
                        <p className="mt-1 break-all text-sm text-[#09090B]">{paypal.account || "—"}</p>
                        <p className="mt-1 text-2xs text-[#71717A]">{t("international.paypal.qrHint")}</p>
                      </div>
                    )}
                  </div>
                )}
                {swift.enabled && (
                  <div className={cn(paypal.enabled && "border-t border-dashed border-[#E4E4E7] pt-3")}>
                    <p className="text-xs font-medium text-[#52525B]">{t("international.swift.title")}</p>
                    <dl className="mt-2 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#71717A]">{t("bank.bankShort")}</dt>
                        <dd className="truncate font-normal text-[#09090B]">{bank.bankName || "—"}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#71717A]">SWIFT / BIC</dt>
                        <dd className="font-normal text-[#09090B]">{swift.swiftCode || "—"}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#71717A]">{t("bank.accountNumberShort")}</dt>
                        <dd className="font-normal text-[#09090B]">{bank.accountNumber || "—"}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#71717A]">{t("bank.accountName")}</dt>
                        <dd className="truncate font-normal text-[#09090B]">{bank.accountName || "—"}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="shrink-0 text-[#71717A]">{t("bank.content")}</dt>
                        <dd className="whitespace-nowrap font-normal text-[#09090B]">{transferContent}</dd>
                      </div>
                    </dl>
                    {swift.note && <p className="mt-2 text-2xs leading-relaxed text-[#71717A]">{swift.note}</p>}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D8] bg-white px-4 py-10 text-center">
                <Globe size={32} strokeWidth={1.25} className="text-[#A1A1AA]" aria-hidden />
                <p className="mt-2 text-xs font-medium text-[#71717A]">{t("international.emptyPreview")}</p>
                <p className="mt-1 text-2xs text-[#A1A1AA]">{t("international.emptyPreviewHint")}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

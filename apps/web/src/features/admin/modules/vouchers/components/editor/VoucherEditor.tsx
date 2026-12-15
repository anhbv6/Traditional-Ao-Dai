"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, Check, ChevronRight, Percent, RotateCcw } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { useNotify } from "@/hooks/useNotify";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDateRangePicker,
  AdminDetailHeader,
  AdminDialog,
  AdminField,
  AdminLangSwitch,
  AdminSegmentedControl,
  AdminSwitch,
  AdminTextArea,
  AdminTextField,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import { createVoucherAction, updateVoucherAction } from "../../actions/vouchers.actions";
import { type AdminVoucher, type DiscountType, type VoucherEditorData, type VoucherFormValues } from "../../types/vouchers.types";
import { SHOP_TIME_ZONE, VOUCHER_CODE_REGEX, dayToIso, toShopDay } from "../../utils/voucherRules";
import { VoucherStateText, VoucherTicket, useOfferText } from "../shared/VoucherParts";

interface VoucherDraft {
  code: string;
  description: string;
  descriptionEn: string;
  discountType: DiscountType;
  valueRaw: string;
  maxRaw: string;
  maxUnlimited: boolean;
  minRaw: string;
  minAnyOrder: boolean;
  limitRaw: string;
  limitUnlimited: boolean;
  perCustomerRaw: string;
  perCustomerUnlimited: boolean;
  excludeCustom: boolean;
  startDay: string;
  endDay: string;
  isActive: boolean;
}

interface DiscountDialogDraft {
  discountType: DiscountType;
  valueRaw: string;
  maxRaw: string;
  maxUnlimited: boolean;
  minRaw: string;
  minAnyOrder: boolean;
}

/** Ô tiền đọc giá trị số nguyên từ phần "sạch" của mask tiền tệ */
const digitsToNumber = (raw: string): number | null => (raw.replace(/\D/g, "") ? Number(raw.replace(/\D/g, "")) : null);

function buildInitialDraft(existing: AdminVoucher | null, today: string): VoucherDraft {
  if (!existing) {
    return {
      code: "",
      description: "",
      descriptionEn: "",
      discountType: "PERCENTAGE",
      valueRaw: "",
      maxRaw: "",
      maxUnlimited: true,
      minRaw: "",
      minAnyOrder: true,
      limitRaw: "",
      limitUnlimited: true,
      perCustomerRaw: "",
      perCustomerUnlimited: true,
      excludeCustom: false,
      startDay: today,
      endDay: "",
      isActive: true,
    };
  }
  return {
    code: existing.code,
    description: existing.description ?? "",
    descriptionEn: existing.descriptionEn ?? "",
    discountType: existing.discountType,
    valueRaw: String(existing.value),
    maxRaw: existing.maxDiscount ? String(existing.maxDiscount) : "",
    maxUnlimited: existing.maxDiscount === null,
    minRaw: existing.minOrderValue ? String(existing.minOrderValue) : "",
    minAnyOrder: existing.minOrderValue === null,
    limitRaw: existing.usageLimit ? String(existing.usageLimit) : "",
    limitUnlimited: existing.usageLimit === null,
    perCustomerRaw: existing.perCustomerLimit ? String(existing.perCustomerLimit) : "",
    perCustomerUnlimited: existing.perCustomerLimit === null,
    excludeCustom: existing.excludeCustom,
    startDay: toShopDay(existing.startDate),
    endDay: toShopDay(existing.endDate),
    isActive: existing.isActive,
  };
}

function OptionSwitchRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#09090B]">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{description}</p>
      </div>
      <AdminSwitch checked={checked} onChange={onChange} label={title} className="shrink-0" />
    </div>
  );
}

/** Nút bật/tắt chế độ tự động (không giới hạn / mọi đơn) đặt cuối ô nhập — bật thì khóa input */
function AutoLimitToggle({ active, label, onToggle }: { active: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={cn(
        "pointer-events-auto inline-flex h-7 shrink-0 cursor-pointer items-center rounded-md px-2 text-2xs font-medium transition-colors",
        active ? "bg-[#18181B] text-white" : "bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7] hover:text-[#09090B]"
      )}
    >
      {label}
    </button>
  );
}

/**
 * Soạn / sửa coupon.
 * - Giữa: khối Thông tin chung (công tắc VI/EN, mã + khoảng ngày, giới hạn lượt có nút tắt/bật không giới hạn, mức độ lượt dùng phẳng, mô tả VI/EN).
 * - Phải: phiếu vé màu xem trước + khối Tùy chọn (Mức giảm bấm mở dialog có bản nháp riêng + công tắc).
 * - Mọi thay đổi chỉ áp dụng vào DB sau khi bấm Lưu và xác nhận; có nút Hoàn tác kèm dialog xác nhận.
 */
export function VoucherEditor({ data }: { data: VoucherEditorData }) {
  const t = useTranslations("AdminPage.vouchers");
  const locale = useLocale() as Locale;
  const format = useFormatter();
  const offerText = useOfferText();
  const notify = useNotify();
  const router = useRouter();
  const existing = data.voucher;
  const today = toShopDay(data.now);
  const codeLocked = Boolean(existing && existing.ordersCount > 0);

  const [baseline, setBaseline] = useState<VoucherDraft>(() => buildInitialDraft(existing, today));
  const [draft, setDraft] = useState<VoucherDraft>(() => buildInitialDraft(existing, today));
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [showErrors, setShowErrors] = useState(false);

  // Dialog cục bộ cho Mức giảm (chỉ đẩy vào draft khi bấm Áp dụng)
  const [discountDraft, setDiscountDraft] = useState<DiscountDialogDraft | null>(null);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const patchDraft = (patch: Partial<VoucherDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const value =
    draft.discountType === "PERCENTAGE"
      ? Number(draft.valueRaw.replace(",", ".")) || 0
      : (digitsToNumber(draft.valueRaw) ?? 0);
  const usageLimit = draft.limitUnlimited ? null : digitsToNumber(draft.limitRaw);
  const perCustomerLimit = draft.perCustomerUnlimited ? null : digitsToNumber(draft.perCustomerRaw);
  const minOrderValue = draft.minAnyOrder ? null : digitsToNumber(draft.minRaw);
  const maxDiscount = draft.discountType === "PERCENTAGE" && !draft.maxUnlimited ? digitsToNumber(draft.maxRaw) : null;

  const rule = {
    discountType: draft.discountType,
    value,
    minOrderValue,
    maxDiscount,
    perCustomerLimit,
    excludeCustom: draft.excludeCustom,
  };
  const normalizedCode = draft.code.trim().toUpperCase();

  const errors = {
    code: !VOUCHER_CODE_REGEX.test(normalizedCode) ? t("errors.code") : null,
    value:
      value <= 0 || (draft.discountType === "PERCENTAGE" && value > 100)
        ? t(draft.discountType === "PERCENTAGE" ? "errors.percent" : "errors.amount")
        : null,
    dateRange: !draft.startDay || !draft.endDay ? t("errors.endRequired") : draft.endDay < draft.startDay ? t("errors.endBeforeStart") : null,
    perCustomerLimit:
      perCustomerLimit !== null && usageLimit !== null && perCustomerLimit > usageLimit ? t("errors.perCustomerExceedsTotal") : null,
  };
  const valid = Object.values(errors).every((error) => error === null);
  const shown = (key: keyof typeof errors) => (showErrors ? (errors[key] ?? undefined) : undefined);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(baseline);

  const save = useMutation({
    mutationFn: (values: VoucherFormValues) =>
      existing ? updateVoucherAction({ voucherId: existing.id, values }) : createVoucherAction(values),
    onSuccess: (res) => {
      if (!res.success) {
        setConfirmSaveOpen(false);
        return notify.error(res.error, existing ? "VOUCHER_UPDATE_FAILED" : "VOUCHER_CREATE_FAILED");
      }
      setBaseline(draft);
      setConfirmSaveOpen(false);
      setShowErrors(false);
      notify.success(existing ? t("toast.saved") : t("toast.created", { code: res.data.code }));
      if (existing) router.refresh();
      else router.replace(`/admin/vouchers/${res.data.id}`);
    },
    onError: () => {
      setConfirmSaveOpen(false);
      notify.error(existing ? "VOUCHER_UPDATE_FAILED" : "VOUCHER_CREATE_FAILED");
    },
  });

  const handleRequestSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (!valid) {
      if (errors.value && !errors.code && !errors.dateRange && !errors.perCustomerLimit) {
        openDiscountDialog();
      }
      return;
    }
    setConfirmSaveOpen(true);
  };

  const handleConfirmSave = () => {
    save.mutate({
      code: normalizedCode,
      description: draft.description.trim(),
      descriptionEn: draft.descriptionEn.trim(),
      discountType: draft.discountType,
      value,
      minOrderValue,
      maxDiscount,
      usageLimit,
      perCustomerLimit,
      excludeCustom: draft.excludeCustom,
      startDay: draft.startDay,
      endDay: draft.endDay,
      isActive: draft.isActive,
    });
  };

  const handleConfirmDiscard = () => {
    setDraft(baseline);
    setShowErrors(false);
    setConfirmDiscardOpen(false);
    notify.success(t("toast.discarded"));
  };

  const openDiscountDialog = () => {
    setDiscountDraft({
      discountType: draft.discountType,
      valueRaw: draft.valueRaw,
      maxRaw: draft.maxRaw,
      maxUnlimited: draft.maxUnlimited,
      minRaw: draft.minRaw,
      minAnyOrder: draft.minAnyOrder,
    });
  };

  const applyDiscountDialog = () => {
    if (!discountDraft) return;
    patchDraft({
      discountType: discountDraft.discountType,
      valueRaw: discountDraft.valueRaw,
      maxRaw: discountDraft.maxUnlimited ? "" : discountDraft.maxRaw,
      maxUnlimited: discountDraft.maxUnlimited,
      minRaw: discountDraft.minAnyOrder ? "" : discountDraft.minRaw,
      minAnyOrder: discountDraft.minAnyOrder,
    });
    setDiscountDraft(null);
  };

  const uncappedPercentWarning = draft.discountType === "PERCENTAGE" && value >= 20 && maxDiscount === null;
  const usedCount = existing?.usedCount ?? 0;
  const usageRatio = usageLimit ? Math.min(100, Math.round((usedCount / Math.max(usageLimit, 1)) * 100)) : null;

  const offer = offerText(rule);
  const discountSummary =
    value > 0
      ? [offer.headline, offer.cap, minOrderValue ? offer.condition.split(" · ")[0] : null].filter(Boolean).join(" · ")
      : t("editor.options.discountUnset");
  const discountError = shown("value");

  // Giá trị tạm trong dialog Mức giảm
  const dialogValue = discountDraft
    ? discountDraft.discountType === "PERCENTAGE"
      ? Number(discountDraft.valueRaw.replace(",", ".")) || 0
      : (digitsToNumber(discountDraft.valueRaw) ?? 0)
    : 0;
  const dialogUncapped = Boolean(
    discountDraft && discountDraft.discountType === "PERCENTAGE" && dialogValue >= 20 && (discountDraft.maxUnlimited || !digitsToNumber(discountDraft.maxRaw))
  );

  return (
    <form onSubmit={handleRequestSave} className="contents">
      <AdminDetailHeader
        isDirty={isDirty}
        backHref="/admin/vouchers"
        backLabel={t("editor.back")}
        title={existing ? existing.code : t("editor.newTitle")}
        badge={existing ? <VoucherStateText voucher={existing} now={data.now} /> : undefined}
        subtitle={existing ? t("editor.usedSubtitle", { used: existing.usedCount, orders: existing.ordersCount }) : t("editor.newSubtitle")}
        actions={
          <div className="flex items-center gap-2">
            {isDirty && (
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => setConfirmDiscardOpen(true)}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                <RotateCcw size={15} aria-hidden />
                {t("editor.discard")}
              </button>
            )}
            <button
              type="submit"
              disabled={save.isPending || (Boolean(existing) && !isDirty)}
              className={ADMIN_PRIMARY_BUTTON_CLASS}
            >
              {save.isPending ? t("processing") : existing ? t("editor.save") : t("editor.create")}
            </button>
          </div>
        }
      />

      <div className="mt-5 space-y-5">
        {codeLocked && (
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
            <p>{t("editor.inUseNotice")}</p>
          </div>
        )}

        <section className={cn(ADMIN_CARD_CLASS, "p-5 sm:p-6")}>
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#09090B]">{t("editor.sections.general")}</h2>
            <AdminLangSwitch value={lang} onChange={setLang} label={t("editor.sections.general")} />
          </header>

          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminTextField
                required
                label={t("editor.field.code")}
                hint={codeLocked ? t("editor.hint.codeLocked") : t("editor.hint.code")}
                value={draft.code}
                disabled={codeLocked}
                onValueChange={(next) => patchDraft({ code: next.toUpperCase().replace(/[^A-Z0-9-]/g, "") })}
                placeholder={t("editor.placeholder.code")}
                error={shown("code")}
                inputClassName="font-mono tracking-wider"
              />

              <AdminField label={t("editor.field.dateRange")} required error={shown("dateRange")}>
                <AdminDateRangePicker
                  start={draft.startDay}
                  end={draft.endDay}
                  onChange={({ start, end }) => patchDraft({ startDay: start, endDay: end })}
                  invalid={Boolean(shown("dateRange"))}
                />
              </AdminField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <AdminTextField
                label={t("editor.field.usageLimit")}
                hint={t("editor.hint.usageLimit")}
                value={draft.limitUnlimited ? "" : draft.limitRaw}
                disabled={draft.limitUnlimited}
                onValueChange={(next) => patchDraft({ limitRaw: next.replace(/\D/g, "") })}
                inputMode="numeric"
                placeholder={t("editor.placeholder.usageLimit")}
                inputClassName="font-mono tabular-nums"
                suffix={
                  <AutoLimitToggle
                    active={draft.limitUnlimited}
                    label={t("editor.autoToggle.unlimited")}
                    onToggle={() =>
                      patchDraft({
                        limitUnlimited: !draft.limitUnlimited,
                        ...(!draft.limitUnlimited ? { limitRaw: "" } : {}),
                      })
                    }
                  />
                }
              />

              <AdminTextField
                label={t("editor.field.perCustomerLimit")}
                hint={t("editor.hint.perCustomerLimit")}
                value={draft.perCustomerUnlimited ? "" : draft.perCustomerRaw}
                disabled={draft.perCustomerUnlimited}
                onValueChange={(next) => patchDraft({ perCustomerRaw: next.replace(/\D/g, "") })}
                inputMode="numeric"
                placeholder={t("editor.placeholder.perCustomerLimit")}
                error={shown("perCustomerLimit")}
                inputClassName="font-mono tabular-nums"
                suffix={
                  <AutoLimitToggle
                    active={draft.perCustomerUnlimited}
                    label={t("editor.autoToggle.unlimited")}
                    onToggle={() =>
                      patchDraft({
                        perCustomerUnlimited: !draft.perCustomerUnlimited,
                        ...(!draft.perCustomerUnlimited ? { perCustomerRaw: "" } : {}),
                      })
                    }
                  />
                }
              />
            </div>

            {/* Mức độ sử dụng lượt dùng — phẳng, không viền khung thừa */}
            <div className="py-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-[#09090B]">{t("editor.usage")}</span>
                <div className="flex items-baseline gap-2 font-mono text-sm tabular-nums">
                  <span className="font-semibold text-[#09090B]">
                    {usedCount}
                    <span className="font-normal text-[#71717A]"> / {usageLimit ?? "∞"}</span>
                  </span>
                  {usageRatio !== null && <span className="text-xs text-[#71717A]">({usageRatio}%)</span>}
                </div>
              </div>
              <div aria-hidden className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-300",
                    usageRatio === null
                      ? "bg-[#71717A]"
                      : usageRatio >= 100
                        ? "bg-rose-600"
                        : usageRatio >= 80
                          ? "bg-amber-500"
                          : "bg-[#18181B]"
                  )}
                  style={{ width: `${usageRatio ?? (usedCount > 0 ? 15 : 0)}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#71717A]">
                <span>{existing ? t("editor.ordersUsed", { count: existing.ordersCount }) : t("editor.usageNewHint")}</span>
                <span>{usageLimit === null ? t("unlimited") : t("editor.usageRemaining", { count: Math.max(0, usageLimit - usedCount) })}</span>
              </div>
            </div>

            <AdminTextArea
              key={`description-${lang}`}
              label={lang === "vi" ? t("editor.field.description") : t("editor.field.descriptionEn")}
              hint={t("editor.hint.description")}
              rows={2}
              maxLength={200}
              value={lang === "vi" ? draft.description : draft.descriptionEn}
              onChange={(event) =>
                lang === "vi"
                  ? patchDraft({ description: event.target.value })
                  : patchDraft({ descriptionEn: event.target.value })
              }
              placeholder={lang === "vi" ? t("editor.placeholder.description") : t("editor.placeholder.descriptionEn")}
            />
          </div>

          {existing && (
            <div className="mt-6 border-t border-dashed border-[#E4E4E7] pt-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-body font-semibold text-[#09090B]">{t("editor.recentOrders.title")}</h3>
                {data.totalDiscountGiven > 0 && (
                  <p className="text-xs text-[#71717A]">
                    {t("editor.recentOrders.totalSaved")}:{" "}
                    <span className="font-mono font-medium tabular-nums text-[#09090B]">
                      {formatVnd(data.totalDiscountGiven, locale)}
                    </span>
                  </p>
                )}
              </div>

              {data.recentOrders.length === 0 ? (
                <p className="text-sm text-[#71717A]">{t("editor.recentOrders.empty")}</p>
              ) : (
                <ul className="divide-y divide-dashed divide-[#E4E4E7]">
                  {data.recentOrders.map((order) => (
                    <li key={order.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-mono font-medium text-[#09090B] hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="truncate text-xs text-[#71717A]">
                          {order.customerName} ·{" "}
                          {format.dateTime(new Date(order.createdAt), {
                            day: "numeric",
                            month: "numeric",
                            year: "numeric",
                            timeZone: SHOP_TIME_ZONE,
                          })}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <p className="text-sm font-medium text-emerald-700">−{formatVnd(order.discountAmount, locale)}</p>
                        <p className="text-xs text-[#71717A]">{formatVnd(order.totalAmount, locale)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <AdminRightRailSlot>
          <aside className="w-full space-y-5">
            <VoucherTicket
              code={normalizedCode}
              rule={rule}
              startDate={draft.startDay ? dayToIso(draft.startDay, "start") : null}
              endDate={draft.endDay ? dayToIso(draft.endDay, "end") : null}
              muted={!draft.isActive}
            />

            <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
              <h2 className="mb-2 text-lg font-semibold text-[#09090B]">{t("editor.sections.options")}</h2>
              <div className="divide-y divide-dashed divide-[#E4E4E7]">
                {/* Mục bấm mở dialog cấu hình Mức giảm */}
                <div className="py-1.5 first:pt-0">
                  <button
                    type="button"
                    onClick={openDiscountDialog}
                    className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-[#F4F4F5]"
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full border",
                        discountError ? "border-rose-200 bg-rose-50 text-rose-600" : "border-[#E4E4E7] bg-white text-[#52525B]"
                      )}
                    >
                      <Percent size={15} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-[#09090B]">{t("editor.sections.discount")}</span>
                      <span
                        className={cn(
                          "mt-0.5 block truncate text-xs",
                          discountError ? "text-rose-600" : uncappedPercentWarning ? "text-amber-700" : "text-[#71717A]"
                        )}
                      >
                        {discountError ?? discountSummary}
                      </span>
                    </span>
                    <ChevronRight
                      size={16}
                      aria-hidden
                      className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]"
                    />
                  </button>
                </div>

                <OptionSwitchRow
                  title={t("editor.options.activeTitle")}
                  description={t("editor.hint.active")}
                  checked={draft.isActive}
                  onChange={(checked) => patchDraft({ isActive: checked })}
                />
                <OptionSwitchRow
                  title={t("editor.options.excludeCustomTitle")}
                  description={t("editor.hint.excludeCustom")}
                  checked={draft.excludeCustom}
                  onChange={(checked) => patchDraft({ excludeCustom: checked })}
                />
              </div>
            </section>

            <p className="text-xs leading-relaxed text-[#A1A1AA]">{t("editor.checkoutNote")}</p>
          </aside>
        </AdminRightRailSlot>
      </div>

      {/* Dialog cấu hình Mức giảm (bản nháp riêng — chỉ cập nhật vào form khi bấm Áp dụng) */}
      {discountDraft && (
        <AdminDialog
          open
          onOpenChange={(open) => !open && setDiscountDraft(null)}
          size="lg"
          icon={Percent}
          title={t("editor.sections.discount")}
          description={t("editor.discountDialog.description")}
          footer={
            <>
              <button type="button" onClick={() => setDiscountDraft(null)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("cancel")}
              </button>
              <button type="button" onClick={applyDiscountDialog} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
                {t("editor.discountDialog.done")}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <AdminField label={t("editor.field.type")}>
              <AdminSegmentedControl
                value={discountDraft.discountType}
                onChange={(next) =>
                  setDiscountDraft((prev) => (prev ? { ...prev, discountType: next, valueRaw: "" } : prev))
                }
                options={[
                  { value: "PERCENTAGE", label: t("editor.type.PERCENTAGE") },
                  { value: "FIXED_AMOUNT", label: t("editor.type.FIXED_AMOUNT") },
                ]}
              />
            </AdminField>

            <div className="grid gap-4 sm:grid-cols-2">
              {discountDraft.discountType === "PERCENTAGE" ? (
                <AdminTextField
                  key="percent"
                  required
                  label={t("editor.field.percent")}
                  value={discountDraft.valueRaw}
                  onValueChange={(next) =>
                    setDiscountDraft((prev) => (prev ? { ...prev, valueRaw: next.replace(/[^0-9.,]/g, "") } : prev))
                  }
                  inputMode="decimal"
                  suffix="%"
                  placeholder={t("editor.placeholder.percent")}
                  inputClassName="font-mono tabular-nums"
                />
              ) : (
                <AdminTextField
                  key="amount"
                  required
                  label={t("editor.field.amount")}
                  mask="currency"
                  suffix="₫"
                  value={discountDraft.valueRaw}
                  onValueChange={(next) => setDiscountDraft((prev) => (prev ? { ...prev, valueRaw: next } : prev))}
                  inputMode="numeric"
                  placeholder={t("editor.placeholder.amount")}
                  inputClassName="font-mono tabular-nums"
                />
              )}

              {discountDraft.discountType === "PERCENTAGE" && (
                <AdminTextField
                  label={t("editor.field.maxDiscount")}
                  hint={t("editor.hint.maxDiscount")}
                  mask="currency"
                  value={discountDraft.maxUnlimited ? "" : discountDraft.maxRaw}
                  disabled={discountDraft.maxUnlimited}
                  onValueChange={(next) => setDiscountDraft((prev) => (prev ? { ...prev, maxRaw: next } : prev))}
                  inputMode="numeric"
                  placeholder={t("editor.placeholder.maxDiscount")}
                  inputClassName="font-mono tabular-nums"
                  suffix={
                    <AutoLimitToggle
                      active={discountDraft.maxUnlimited}
                      label={t("editor.autoToggle.unlimited")}
                      onToggle={() =>
                        setDiscountDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                maxUnlimited: !prev.maxUnlimited,
                                ...(!prev.maxUnlimited ? { maxRaw: "" } : {}),
                              }
                            : prev
                        )
                      }
                    />
                  }
                />
              )}

              <AdminTextField
                label={t("editor.field.minOrder")}
                hint={t("editor.hint.minOrder")}
                mask="currency"
                value={discountDraft.minAnyOrder ? "" : discountDraft.minRaw}
                disabled={discountDraft.minAnyOrder}
                onValueChange={(next) => setDiscountDraft((prev) => (prev ? { ...prev, minRaw: next } : prev))}
                inputMode="numeric"
                placeholder={t("editor.placeholder.minOrder")}
                inputClassName="font-mono tabular-nums"
                suffix={
                  <AutoLimitToggle
                    active={discountDraft.minAnyOrder}
                    label={t("editor.autoToggle.anyOrder")}
                    onToggle={() =>
                      setDiscountDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              minAnyOrder: !prev.minAnyOrder,
                              ...(!prev.minAnyOrder ? { minRaw: "" } : {}),
                            }
                          : prev
                      )
                    }
                  />
                }
              />
            </div>

            {dialogUncapped && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
                <p>{t("editor.uncappedWarning")}</p>
              </div>
            )}
          </div>
        </AdminDialog>
      )}

      {/* Dialog xác nhận Hoàn tác */}
      <AdminDialog
        open={confirmDiscardOpen}
        onOpenChange={setConfirmDiscardOpen}
        icon={RotateCcw}
        title={t("editor.discardDialog.title")}
        description={t("editor.discardDialog.description")}
        footer={
          <>
            <button type="button" onClick={() => setConfirmDiscardOpen(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
              {t("cancel")}
            </button>
            <button type="button" onClick={handleConfirmDiscard} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
              {t("editor.discardDialog.confirm")}
            </button>
          </>
        }
      >
        <p className="text-sm text-[#3F3F46]">{t("editor.discardDialog.body")}</p>
      </AdminDialog>

      {/* Dialog xác nhận Lưu / Tạo coupon */}
      <AdminDialog
        open={confirmSaveOpen}
        onOpenChange={(open) => !save.isPending && setConfirmSaveOpen(open)}
        icon={Check}
        title={existing ? t("editor.saveDialog.titleEdit") : t("editor.saveDialog.titleCreate")}
        description={existing ? t("editor.saveDialog.descriptionEdit", { code: normalizedCode }) : t("editor.saveDialog.descriptionCreate", { code: normalizedCode })}
        footer={
          <>
            <button
              type="button"
              disabled={save.isPending}
              onClick={() => setConfirmSaveOpen(false)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={save.isPending}
              onClick={handleConfirmSave}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {save.isPending ? t("processing") : existing ? t("editor.save") : t("editor.create")}
            </button>
          </>
        }
      >
        <p className="text-sm text-[#3F3F46]">
          {t("editor.saveDialog.summary", {
            code: normalizedCode,
            offer: discountSummary,
            status: draft.isActive ? t("editor.activeOn") : t("editor.activeOff"),
          })}
        </p>
      </AdminDialog>
    </form>
  );
}

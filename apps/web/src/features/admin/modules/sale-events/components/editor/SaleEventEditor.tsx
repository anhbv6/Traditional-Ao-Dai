"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, ChevronRight, Copy, Flag, MoreHorizontal, Pause, Percent, Plus, RotateCcw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
  AdminDatePicker,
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
import { createSaleEventAction, updateSaleEventAction } from "../../actions/saleEvents.actions";
import { useSaleEventActions } from "../../hooks/useSaleEventActions";
import {
  type AdminSaleEvent,
  type SaleDiscountType,
  type SaleEventEditorData,
  type SaleEventFormValues,
  type SaleProductRule,
  type SaleScope,
} from "../../types/saleEvents.types";
import {
  DAY_MS,
  DEEP_DISCOUNT_PERCENT,
  TIME_REGEX,
  computeSalePrice,
  effectiveEnd,
  findConflicts,
  productsInScope,
  saleState,
  shopPartsToIso,
  toShopParts,
} from "../../utils/saleRules";
import { SaleStateText, useSaleDateText, useSaleOfferText } from "../shared/SaleParts";
import { PublishChecklist, SaleActivityLog, SaleResults, StorefrontPreview, type CheckItem } from "./SaleAside";
import { SaleProductsCard, buildProductRows } from "./SaleProductsCard";
import { ScopePickerDialog, type PickerOption } from "../dialog/ScopePickerDialog";

const BADGE_MAX = 18;

interface SaleEventDraft {
  name: string;
  nameEn: string;
  badge: string;
  badgeEn: string;
  description: string;
  descriptionEn: string;
  startDay: string;
  startTime: string;
  endDay: string;
  endTime: string;
  discountType: SaleDiscountType;
  valueRaw: string;
  scope: SaleScope;
  scopeIds: string[];
  excludeCustom: boolean;
  excludedProductIds: string[];
  productRules: Record<string, SaleProductRule>;
  perCustomerRaw: string;
  perCustomerUnlimited: boolean;
  stackWithCoupon: boolean;
  showCountdown: boolean;
  featuredOnHome: boolean;
}

interface DiscountDialogDraft {
  discountType: SaleDiscountType;
  valueRaw: string;
}

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const digits = (raw: string) => (raw.replace(/\D/g, "") ? Number(raw.replace(/\D/g, "")) : null);

function buildInitialDraft(seed: AdminSaleEvent | null, today: string): SaleEventDraft {
  const initialStart = seed ? toShopParts(seed.startAt) : { day: addDays(today, 1), time: "00:00" };
  const initialEnd = seed ? toShopParts(seed.endAt) : { day: addDays(today, 7), time: "23:59" };
  return {
    name: seed?.name ?? "",
    nameEn: seed?.nameEn ?? "",
    badge: seed?.badge ?? "",
    badgeEn: seed?.badgeEn ?? "",
    description: seed?.description ?? "",
    descriptionEn: seed?.descriptionEn ?? "",
    startDay: initialStart.day,
    startTime: initialStart.time,
    endDay: initialEnd.day,
    endTime: initialEnd.time,
    discountType: seed?.discountType ?? "PERCENTAGE",
    valueRaw: seed && seed.value > 0 ? String(seed.value) : "",
    scope: seed?.scope ?? "COLLECTIONS",
    scopeIds: seed?.scopeIds ?? [],
    excludeCustom: seed?.excludeCustom ?? true,
    excludedProductIds: seed?.excludedProductIds ?? [],
    productRules: seed?.productRules ?? {},
    perCustomerRaw: seed?.perCustomerLimit ? String(seed.perCustomerLimit) : "",
    perCustomerUnlimited: seed ? seed.perCustomerLimit === null : true,
    stackWithCoupon: seed?.stackWithCoupon ?? false,
    showCountdown: seed?.showCountdown ?? true,
    featuredOnHome: seed?.featuredOnHome ?? false,
  };
}

function OptionSwitchRow({
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#09090B]">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{description}</p>
      </div>
      <AdminSwitch checked={checked} disabled={disabled} onChange={onChange} label={title} className="shrink-0" />
    </div>
  );
}

function AutoLimitToggle({
  active,
  disabled,
  label,
  onToggle,
}: {
  active: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      aria-pressed={active}
      className={cn(
        "pointer-events-auto inline-flex h-7 shrink-0 cursor-pointer items-center rounded-md px-2 text-2xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        active ? "bg-[#18181B] text-white" : "bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7] hover:text-[#09090B]"
      )}
    >
      {label}
    </button>
  );
}

/**
 * Soạn / xem chương trình sale (dữ liệu thật từ DB):
 * - Giữa: Thông tin chung (VI/EN, khoảng ngày + giờ, phạm vi, giới hạn mỗi khách) + Bảng sản phẩm áp dụng.
 * - Phải: Xem trước thẻ sản phẩm storefront + Khối Tùy chọn (Mức giảm mở dialog + 4 công tắc) + Kiểm tra + Kết quả bán + Nhật ký.
 * - Đồng bộ flow Hoàn tác & dialog xác nhận cho Lưu / Công bố / Hoàn tác / Kết thúc sớm.
 */
export function SaleEventEditor({ data }: { data: SaleEventEditorData }) {
  const t = useTranslations("AdminPage.saleEvents");
  const locale = useLocale() as Locale;
  const notify = useNotify();
  const router = useRouter();
  const offerText = useSaleOfferText();
  const dateText = useSaleDateText();

  const today = toShopParts(data.now).day;
  const existing = data.event;
  const seed = existing ?? data.template;

  const [baseline, setBaseline] = useState<SaleEventDraft>(() => buildInitialDraft(seed, today));
  const [draft, setDraft] = useState<SaleEventDraft>(() => buildInitialDraft(seed, today));
  const [lang, setLang] = useState<AdminContentLang>("vi");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [discountDraft, setDiscountDraft] = useState<DiscountDialogDraft | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmSaveMode, setConfirmSaveMode] = useState<"draft" | "publish" | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const { setStatus, endEarly } = useSaleEventActions(() => setConfirmEnd(false));

  const patchDraft = (patch: Partial<SaleEventDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const state = existing ? saleState(existing, data.now) : "DRAFT";
  const readOnly = state === "ENDED";
  const started = state === "RUNNING" || state === "PAUSED";

  // ─── Giá trị suy ra ──────────────────────────────────────────────────────
  const value =
    draft.discountType === "PERCENTAGE"
      ? Number(draft.valueRaw.replace(",", ".")) || 0
      : (digits(draft.valueRaw) ?? 0);
  const rule = { discountType: draft.discountType, value };
  const timesValid =
    TIME_REGEX.test(draft.startTime) &&
    TIME_REGEX.test(draft.endTime) &&
    Boolean(draft.startDay) &&
    Boolean(draft.endDay);
  const startAt = timesValid ? shopPartsToIso(draft.startDay, draft.startTime) : null;
  const endAt = timesValid ? shopPartsToIso(draft.endDay, draft.endTime) : null;

  const evalDraft = {
    id: existing?.id ?? "__new__",
    scope: draft.scope,
    scopeIds: draft.scopeIds,
    excludeCustom: draft.excludeCustom,
    excludedProductIds: draft.excludedProductIds,
    productRules: draft.productRules,
    startAt: startAt ?? data.now,
    endAt: endAt ?? data.now,
  };
  const inScope = productsInScope(evalDraft, data.products);
  const conflicts = findConflicts(evalDraft, data.others, data.products, data.now);
  const rows = buildProductRows(inScope, evalDraft, rule, conflicts);
  const appliedRows = rows.filter((row) => !row.excluded);
  const featuredElsewhere = data.others.find((other) => {
    const otherState = saleState(other, data.now);
    return (
      other.featuredOnHome &&
      (otherState === "RUNNING" || otherState === "SCHEDULED") &&
      startAt &&
      endAt &&
      other.startAt < endAt &&
      startAt < effectiveEnd(other)
    );
  });

  // ─── Lỗi ─────────────────────────────────────────────────────────────────
  const errors = {
    name: !draft.name.trim() ? t("errors.name") : null,
    badge: !draft.badge.trim() ? t("errors.badge") : null,
    value:
      value <= 0
        ? t(`errors.value.${draft.discountType}`)
        : draft.discountType === "PERCENTAGE" && value > 90
          ? t("errors.percentMax")
          : null,
    time: !timesValid
      ? t("errors.time")
      : endAt! <= startAt!
        ? t("errors.endBeforeStart")
        : endAt! <= data.now
          ? t("errors.endPast")
          : null,
  };
  const shown = (key: keyof typeof errors) => (showErrors ? (errors[key] ?? undefined) : undefined);

  // ─── Kiểm tra trước khi công bố ──────────────────────────────────────────
  const count = (warning: (typeof rows)[number]["warnings"][number]) =>
    appliedRows.filter((row) => row.warnings.includes(warning)).length;
  const durationDays = startAt && endAt ? (Date.parse(endAt) - Date.parse(startAt)) / DAY_MS : 0;
  const checks: CheckItem[] = [
    appliedRows.length > 0
      ? { key: "products", status: "ok", label: t("check.products", { count: appliedRows.length }) }
      : { key: "products", status: "block", label: t("check.noProducts"), detail: t("check.noProductsDetail") },
    errors.time
      ? { key: "time", status: "block", label: errors.time }
      : {
          key: "time",
          status: "ok",
          label: t("check.time", { days: Math.max(1, Math.round(durationDays)) }),
          detail: `${dateText(startAt!, true)} → ${dateText(endAt!, true)}`,
        },
    errors.value ? { key: "value", status: "block", label: errors.value } : { key: "value", status: "ok", label: offerText(rule) },
    ...(errors.name || errors.badge ? [{ key: "text", status: "block" as const, label: errors.name ?? errors.badge ?? "" }] : []),
    ...(count("DEEP")
      ? [{ key: "deep", status: "warn" as const, label: t("check.deep", { count: count("DEEP"), percent: DEEP_DISCOUNT_PERCENT }), detail: t("check.deepDetail") }]
      : []),
    ...(count("CONFLICT")
      ? [{ key: "conflict", status: "warn" as const, label: t("check.conflict", { count: count("CONFLICT") }), detail: t("check.conflictDetail") }]
      : []),
    ...(count("OUT_OF_STOCK")
      ? [{ key: "stock", status: "warn" as const, label: t("check.stock", { count: count("OUT_OF_STOCK") }), detail: t("check.stockDetail") }]
      : []),
    ...(count("NO_DISCOUNT") ? [{ key: "noDiscount", status: "warn" as const, label: t("check.noDiscount", { count: count("NO_DISCOUNT") }) }] : []),
    ...(!draft.nameEn.trim() || !draft.badgeEn.trim()
      ? [{ key: "en", status: "warn" as const, label: t("check.english"), detail: t("check.englishDetail") }]
      : []),
    ...(draft.featuredOnHome && featuredElsewhere
      ? [{ key: "home", status: "warn" as const, label: t("check.home", { name: featuredElsewhere.name }) }]
      : []),
  ];
  const blocking = checks.some((check) => check.status === "block");
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);

  // ─── Mutation lưu thật vào DB ────────────────────────────────────────────
  const save = useMutation({
    mutationFn: ({ values }: { values: SaleEventFormValues; mode: "draft" | "publish" }) =>
      existing ? updateSaleEventAction({ saleEventId: existing.id, values }) : createSaleEventAction(values),
    onSuccess: (res, { mode }) => {
      setConfirmSaveMode(null);
      if (!res.success) return notify.error(res.error, existing ? "SALE_EVENT_UPDATE_FAILED" : "SALE_EVENT_CREATE_FAILED");
      setBaseline(draft);
      setShowErrors(false);
      if (!existing) {
        notify.success(mode === "draft" ? t("toast.createdDraft", { name: res.data.name }) : t("toast.createdPublished", { name: res.data.name }));
        router.replace(`/admin/sale-events/${res.data.id}`);
        return;
      }
      notify.success(
        mode === "draft"
          ? t("toast.savedDraft")
          : existing.status === "DRAFT"
            ? t("toast.published", { name: res.data.name })
            : t("toast.saved")
      );
      router.refresh();
    },
    onError: () => {
      setConfirmSaveMode(null);
      notify.error(existing ? "SALE_EVENT_UPDATE_FAILED" : "SALE_EVENT_CREATE_FAILED");
    },
  });

  const buildPayload = (publish: boolean): SaleEventFormValues => ({
    name: draft.name.trim(),
    nameEn: draft.nameEn.trim(),
    badge: draft.badge.trim(),
    badgeEn: draft.badgeEn.trim(),
    description: draft.description.trim(),
    descriptionEn: draft.descriptionEn.trim(),
    startAt: startAt ?? existing?.startAt ?? data.now,
    endAt: endAt ?? existing?.endAt ?? new Date(Date.parse(data.now) + 7 * DAY_MS).toISOString(),
    discountType: draft.discountType,
    value,
    scope: draft.scope,
    scopeIds: draft.scope === "ALL" ? [] : draft.scopeIds,
    excludeCustom: draft.excludeCustom,
    excludedProductIds: draft.excludedProductIds,
    productRules: Object.entries(draft.productRules)
      .filter(([, item]) => item.overridePrice !== null || item.quota !== null)
      .map(([productId, item]) => ({
        productId,
        overridePrice: item.overridePrice,
        quota: item.quota,
      })),
    perCustomerLimit: draft.perCustomerUnlimited ? null : digits(draft.perCustomerRaw),
    stackWithCoupon: draft.stackWithCoupon,
    showCountdown: draft.showCountdown,
    featuredOnHome: draft.featuredOnHome,
    publish,
  });

  const handleRequestPublishOrSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (readOnly) return;
    setShowErrors(true);
    if (blocking) {
      if (errors.value && !errors.name && !errors.badge && !errors.time) openDiscountDialog();
      return notify.error("SALE_EVENT_INVALID");
    }
    setConfirmSaveMode("publish");
  };

  const handleRequestDraft = () => {
    if (readOnly) return;
    setShowErrors(true);
    if (errors.name) return notify.error("SALE_EVENT_NAME_REQUIRED");
    if (errors.time) return notify.error("SALE_EVENT_INVALID_DATES");
    setConfirmSaveMode("draft");
  };

  const handleConfirmSave = () => {
    if (!confirmSaveMode) return;
    const publish = confirmSaveMode === "publish";
    save.mutate({ values: buildPayload(publish), mode: confirmSaveMode });
  };

  const handleConfirmDiscard = () => {
    setDraft(baseline);
    setShowErrors(false);
    setConfirmDiscard(false);
    notify.success(t("toast.discarded"));
  };

  // ─── Dialog Mức giảm (bản nháp cục bộ) ───────────────────────────────────
  const openDiscountDialog = () => {
    if (readOnly) return;
    setDiscountDraft({ discountType: draft.discountType, valueRaw: draft.valueRaw });
  };

  const applyDiscountDialog = () => {
    if (!discountDraft) return;
    patchDraft({ discountType: discountDraft.discountType, valueRaw: discountDraft.valueRaw });
    setDiscountDraft(null);
  };

  const dialogValue = discountDraft
    ? discountDraft.discountType === "PERCENTAGE"
      ? Number(discountDraft.valueRaw.replace(",", ".")) || 0
      : (digits(discountDraft.valueRaw) ?? 0)
    : 0;
  const exampleBase = appliedRows[0]?.product.basePrice ?? 1_890_000;
  const dialogExampleSale = discountDraft
    ? computeSalePrice(exampleBase, { discountType: discountDraft.discountType, value: dialogValue })
    : exampleBase;

  // ─── Phạm vi ─────────────────────────────────────────────────────────────
  const scopeOptions: PickerOption[] =
    draft.scope === "COLLECTIONS"
      ? data.collections.map((option) => ({
          id: option.id,
          name: option.name,
          meta: t("productCount", { count: data.products.filter((product) => product.isActive && product.collectionIds.includes(option.id)).length }),
        }))
      : draft.scope === "CATEGORIES"
        ? data.categories.map((option) => ({
            id: option.id,
            name: option.name,
            meta: t("productCount", { count: data.products.filter((product) => product.isActive && product.categoryId === option.id).length }),
          }))
        : data.products.map((product) => ({
            id: product.id,
            name: product.name,
            meta: `${product.code} · ${product.categoryName} · ${formatVnd(product.basePrice, locale)}`,
            disabledReason: product.isActive ? undefined : t("picker.inactive"),
          }));
  const scopeName = (id: string) => scopeOptions.find((option) => option.id === id)?.name ?? id;

  const changeRule = (productId: string, change: Partial<SaleProductRule>) =>
    setDraft((current) => {
      const prev = current.productRules[productId] ?? { overridePrice: null, quota: null, sold: 0 };
      return { ...current, productRules: { ...current.productRules, [productId]: { ...prev, ...change } } };
    });

  // ─── Đầu trang ───────────────────────────────────────────────────────────
  const headerMenu: AppMenuEntry[] = [];
  if (existing && !readOnly) {
    if (state === "RUNNING" || state === "SCHEDULED")
      headerMenu.push({
        key: "pause",
        label: t("menu.pause"),
        description: t("menu.pauseHint"),
        icon: Pause,
        disabled: setStatus.isPending,
        onSelect: () => setStatus.mutate({ saleEventId: existing.id, status: "PAUSED", name: existing.name }),
      });
    headerMenu.push({ key: "duplicate", label: t("menu.duplicate"), icon: Copy, href: `/admin/sale-events/new?from=${existing.id}` });
    if (state !== "DRAFT")
      headerMenu.push(
        { type: "separator", key: "sep" },
        { key: "end", label: t("menu.endNow"), icon: Flag, tone: "danger", onSelect: () => setConfirmEnd(true) }
      );
  }

  const startsNow = startAt !== null && startAt <= data.now;
  const titleText = existing?.name || draft.name || t("editor.newTitle");
  const subtitle = readOnly
    ? t("editor.endedSubtitle")
    : dirty
      ? t("editor.unsaved")
      : existing
        ? t("editor.savedSubtitle", { actor: existing.createdBy, date: dateText(existing.updatedAt, true) })
        : data.template
          ? t("editor.copySubtitle")
          : t("editor.newSubtitle");
  const discountError = shown("value");
  const discountSummary = value > 0 ? offerText(rule) : t("editor.options.discountUnset");

  return (
    <form onSubmit={handleRequestPublishOrSave} noValidate className="contents">
      <AdminDetailHeader
        isDirty={dirty && !readOnly}
        backHref="/admin/sale-events"
        backLabel={t("editor.back")}
        title={titleText}
        badge={existing ? <span className="text-sm"><SaleStateText event={existing} now={data.now} /></span> : undefined}
        subtitle={<span className={cn(dirty && !readOnly && "text-amber-700")}>{subtitle}</span>}
        actions={
          readOnly ? (
            existing && (
              <button type="button" onClick={() => router.push(`/admin/sale-events/new?from=${existing.id}`)} className={ADMIN_PRIMARY_BUTTON_CLASS}>
                <Copy size={15} aria-hidden /> {t("editor.rerun")}
              </button>
            )
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {headerMenu.length > 0 && (
                <AppMenu
                  tone="admin"
                  width={240}
                  align="end"
                  items={headerMenu}
                  trigger={
                    <button type="button" aria-label={t("editor.more")} className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "border border-[#E4E4E7] bg-white")}>
                      <MoreHorizontal size={18} />
                    </button>
                  }
                />
              )}
              {dirty && (
                <button
                  type="button"
                  disabled={save.isPending}
                  onClick={() => setConfirmDiscard(true)}
                  className={ADMIN_SECONDARY_BUTTON_CLASS}
                >
                  <RotateCcw size={15} aria-hidden />
                  {t("editor.discard")}
                </button>
              )}
              {state === "PAUSED" && existing && (
                <button
                  type="button"
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ saleEventId: existing.id, status: "PUBLISHED", name: existing.name })}
                  className={ADMIN_SECONDARY_BUTTON_CLASS}
                >
                  {t("menu.resume")}
                </button>
              )}
              {(!existing || state === "DRAFT") && (
                <button type="button" disabled={save.isPending} onClick={handleRequestDraft} className={ADMIN_SECONDARY_BUTTON_CLASS}>
                  {t("editor.saveDraft")}
                </button>
              )}
              <button
                type="submit"
                disabled={save.isPending || (Boolean(existing) && state !== "DRAFT" && !dirty)}
                className={ADMIN_PRIMARY_BUTTON_CLASS}
              >
                {save.isPending
                  ? t("editor.saving")
                  : !existing || state === "DRAFT"
                    ? startsNow
                      ? t("editor.publishNow")
                      : t("editor.publish")
                    : t("editor.save")}
              </button>
            </div>
          )
        }
      />

      <div className="mt-5 space-y-5">
        {(state === "PAUSED" || readOnly || started) && (
          <div
            className={cn(
              "rounded-xl px-4 py-3 text-sm",
              state === "PAUSED"
                ? "bg-rose-50 text-rose-800"
                : readOnly
                  ? "bg-[#F4F4F5] text-[#52525B]"
                  : "bg-amber-50 text-amber-900"
            )}
          >
            {state === "PAUSED" ? t("banner.paused") : readOnly ? t("banner.ended") : t("banner.running")}
          </div>
        )}

        <fieldset disabled={readOnly} className="@container min-w-0 space-y-5">
          {/* Khối 1: Thông tin chung (VI/EN · Thời gian · Phạm vi · Giới hạn mỗi khách) */}
          <section className={cn(ADMIN_CARD_CLASS, "p-5 sm:p-6")}>
            <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[#09090B]">{t("editor.sections.general")}</h2>
              <AdminLangSwitch value={lang} onChange={setLang} label={t("editor.sections.general")} />
            </header>

            <div className="space-y-4">
              <div className="grid gap-4 @xl:grid-cols-[minmax(0,1fr)_220px]">
                <AdminTextField
                  key={`name-${lang}`}
                  clearable
                  required={lang === "vi"}
                  label={lang === "vi" ? t("editor.field.name") : t("editor.field.nameEn")}
                  hint={t("editor.hint.name")}
                  value={lang === "vi" ? draft.name : draft.nameEn}
                  onValueChange={(next) => patchDraft(lang === "vi" ? { name: next } : { nameEn: next })}
                  placeholder={lang === "vi" ? t("editor.placeholder.name") : t("editor.placeholder.nameEn")}
                  maxLength={80}
                  error={lang === "vi" ? shown("name") : undefined}
                />
                <AdminTextField
                  key={`badge-${lang}`}
                  required={lang === "vi"}
                  label={lang === "vi" ? t("editor.field.badge") : t("editor.field.badgeEn")}
                  hint={t("editor.hint.badge", { max: BADGE_MAX })}
                  value={lang === "vi" ? draft.badge : draft.badgeEn}
                  onValueChange={(next) => patchDraft(lang === "vi" ? { badge: next } : { badgeEn: next })}
                  placeholder={lang === "vi" ? t("editor.placeholder.badge") : t("editor.placeholder.badgeEn")}
                  maxLength={BADGE_MAX}
                  error={lang === "vi" ? shown("badge") : undefined}
                />
              </div>

              {started ? (
                <div className="grid gap-4 @xl:grid-cols-2">
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px]">
                    <AdminField label={t("editor.field.start")} hint={t("editor.hint.startLocked")}>
                      <AdminDatePicker value={draft.startDay} onChange={() => {}} disabled />
                    </AdminField>
                    <AdminTextField
                      label={t("editor.field.startTime")}
                      value={draft.startTime}
                      disabled
                      inputClassName="font-mono tabular-nums"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px]">
                    <AdminField label={t("editor.field.end")} required error={shown("time")}>
                      <AdminDatePicker
                        value={draft.endDay}
                        min={draft.startDay}
                        onChange={(endDay) => patchDraft({ endDay })}
                        invalid={Boolean(shown("time"))}
                        disabled={readOnly}
                      />
                    </AdminField>
                    <AdminTextField
                      label={t("editor.field.endTime")}
                      value={draft.endTime}
                      onValueChange={(next) => patchDraft({ endTime: next.replace(/[^0-9:]/g, "").slice(0, 5) })}
                      placeholder="23:59"
                      inputClassName="font-mono tabular-nums"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 @xl:grid-cols-[minmax(0,1fr)_120px_120px]">
                  <AdminField label={t("editor.field.dateRange")} required error={shown("time")}>
                    <AdminDateRangePicker
                      start={draft.startDay}
                      end={draft.endDay}
                      onChange={({ start, end }) => patchDraft({ startDay: start, endDay: end })}
                      invalid={Boolean(shown("time"))}
                      disabled={readOnly}
                    />
                  </AdminField>
                  <AdminTextField
                    label={t("editor.field.startTime")}
                    value={draft.startTime}
                    onValueChange={(next) => patchDraft({ startTime: next.replace(/[^0-9:]/g, "").slice(0, 5) })}
                    placeholder="00:00"
                    inputClassName="font-mono tabular-nums"
                  />
                  <AdminTextField
                    label={t("editor.field.endTime")}
                    value={draft.endTime}
                    onValueChange={(next) => patchDraft({ endTime: next.replace(/[^0-9:]/g, "").slice(0, 5) })}
                    placeholder="23:59"
                    inputClassName="font-mono tabular-nums"
                  />
                </div>
              )}

              <div className="grid gap-4 @xl:grid-cols-2">
                <AdminField label={t("editor.field.scope")}>
                  <AdminSegmentedControl
                    value={draft.scope}
                    onChange={(next) => patchDraft({ scope: next, scopeIds: [] })}
                    options={(["ALL", "COLLECTIONS", "CATEGORIES", "PRODUCTS"] as const).map((item) => ({
                      value: item,
                      label: t(`scope.${item}`),
                    }))}
                  />
                </AdminField>

                <AdminTextField
                  label={t("editor.field.perCustomer")}
                  hint={t("editor.hint.perCustomer")}
                  value={draft.perCustomerUnlimited ? "" : draft.perCustomerRaw}
                  disabled={readOnly || draft.perCustomerUnlimited}
                  onValueChange={(next) => patchDraft({ perCustomerRaw: next.replace(/\D/g, "") })}
                  inputMode="numeric"
                  placeholder={t("editor.placeholder.perCustomer")}
                  inputClassName="font-mono tabular-nums"
                  suffix={
                    <AutoLimitToggle
                      active={draft.perCustomerUnlimited}
                      disabled={readOnly}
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

              {draft.scope !== "ALL" && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => setPickerOpen(true)}
                      className={ADMIN_SECONDARY_BUTTON_CLASS}
                    >
                      <Plus size={15} aria-hidden />
                      {t(`editor.pickScope.${draft.scope}`)}
                    </button>
                    <span className="text-xs text-[#71717A]">
                      {draft.scopeIds.length > 0
                        ? t("editor.scopeSelected", { count: draft.scopeIds.length, products: inScope.length })
                        : t("editor.scopeEmpty")}
                    </span>
                  </div>
                  {draft.scopeIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {draft.scopeIds.map((id) => (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F4F4F5] px-2.5 py-1 text-xs text-[#09090B]"
                        >
                          {scopeName(id)}
                          {!readOnly && (
                            <button
                              type="button"
                              aria-label={t("editor.removeScope", { name: scopeName(id) })}
                              onClick={() => patchDraft({ scopeIds: draft.scopeIds.filter((item) => item !== id) })}
                              className="cursor-pointer text-[#71717A] hover:text-[#09090B]"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <AdminTextArea
                key={`description-${lang}`}
                label={lang === "vi" ? t("editor.field.description") : t("editor.field.descriptionEn")}
                hint={t("editor.hint.description")}
                rows={2}
                maxLength={300}
                value={lang === "vi" ? draft.description : draft.descriptionEn}
                onChange={(event) =>
                  patchDraft(lang === "vi" ? { description: event.target.value } : { descriptionEn: event.target.value })
                }
                placeholder={lang === "vi" ? t("editor.placeholder.description") : t("editor.placeholder.descriptionEn")}
              />
            </div>
          </section>

          {/* Khối 2: Bảng sản phẩm áp dụng */}
          <SaleProductsCard
            rows={rows}
            readOnly={readOnly}
            showSold={Boolean(existing && state !== "DRAFT")}
            onRuleChange={changeRule}
            onToggleExcluded={(productId, exclude) =>
              patchDraft({
                excludedProductIds: exclude
                  ? [...new Set([...draft.excludedProductIds, productId])]
                  : draft.excludedProductIds.filter((id) => id !== productId),
              })
            }
          />
        </fieldset>

        {/* Cột phải: Xem trước · Tùy chọn (Mức giảm + 4 công tắc) · Kiểm tra · Kết quả · Nhật ký */}
        <AdminRightRailSlot>
          <aside className="w-full space-y-5">
            <StorefrontPreview
              rows={rows}
              previewId={previewId}
              onPreviewChange={setPreviewId}
              badge={(lang === "en" ? draft.badgeEn : draft.badge) || draft.badge}
              startAt={startAt}
              endAt={endAt}
              showCountdown={draft.showCountdown}
              now={data.now}
            />

            <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
              <h2 className="mb-2 text-lg font-semibold text-[#09090B]">{t("editor.sections.options")}</h2>
              <div className="divide-y divide-dashed divide-[#E4E4E7]">
                <div className="py-1.5 first:pt-0">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={openDiscountDialog}
                    className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-60"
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
                      <span className={cn("mt-0.5 block truncate text-xs", discountError ? "text-rose-600" : "text-[#71717A]")}>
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
                  title={t("editor.field.excludeCustom")}
                  description={t("editor.hint.excludeCustom")}
                  checked={draft.excludeCustom}
                  disabled={readOnly}
                  onChange={(checked) => patchDraft({ excludeCustom: checked })}
                />
                <OptionSwitchRow
                  title={t("editor.field.stackWithCoupon")}
                  description={t("editor.hint.stackWithCoupon")}
                  checked={draft.stackWithCoupon}
                  disabled={readOnly}
                  onChange={(checked) => patchDraft({ stackWithCoupon: checked })}
                />
                <OptionSwitchRow
                  title={t("editor.field.showCountdown")}
                  description={t("editor.hint.showCountdown")}
                  checked={draft.showCountdown}
                  disabled={readOnly}
                  onChange={(checked) => patchDraft({ showCountdown: checked })}
                />
                <OptionSwitchRow
                  title={t("editor.field.featuredOnHome")}
                  description={t("editor.hint.featuredOnHome")}
                  checked={draft.featuredOnHome}
                  disabled={readOnly}
                  onChange={(checked) => patchDraft({ featuredOnHome: checked })}
                />
              </div>
            </section>

            {!readOnly && <PublishChecklist items={checks} live={Boolean(existing && state !== "DRAFT")} />}
            {existing?.stats && <SaleResults stats={existing.stats} products={data.products} />}
            {existing && existing.activity.length > 0 && <SaleActivityLog activity={existing.activity} />}
          </aside>
        </AdminRightRailSlot>
      </div>

      {/* Dialog chọn phạm vi */}
      {pickerOpen && draft.scope !== "ALL" && (
        <ScopePickerDialog
          open
          onOpenChange={setPickerOpen}
          title={t(`editor.pickScope.${draft.scope}`)}
          options={scopeOptions}
          selected={draft.scopeIds}
          onConfirm={(ids) => patchDraft({ scopeIds: ids })}
        />
      )}

      {/* Dialog cấu hình Mức giảm */}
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
            <AdminField label={t("editor.field.discountType")}>
              <AdminSegmentedControl
                value={discountDraft.discountType}
                onChange={(next) =>
                  setDiscountDraft((prev) => (prev ? { ...prev, discountType: next, valueRaw: "" } : prev))
                }
                options={(["PERCENTAGE", "FIXED_AMOUNT", "FIXED_PRICE"] as const).map((item) => ({
                  value: item,
                  label: t(`discountType.${item}`),
                }))}
              />
            </AdminField>

            {discountDraft.discountType === "PERCENTAGE" ? (
              <AdminTextField
                key="sale-percent"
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
                key={`sale-${discountDraft.discountType}`}
                required
                label={t(discountDraft.discountType === "FIXED_AMOUNT" ? "editor.field.fixedAmount" : "editor.field.fixedPrice")}
                mask="currency"
                suffix="₫"
                value={discountDraft.valueRaw}
                onValueChange={(next) => setDiscountDraft((prev) => (prev ? { ...prev, valueRaw: next } : prev))}
                inputMode="numeric"
                placeholder={t("editor.placeholder.amount")}
                inputClassName="font-mono tabular-nums"
              />
            )}

            <p className="text-xs text-[#71717A]">
              {t("editor.offerExample", {
                base: formatVnd(exampleBase, locale),
                sale: formatVnd(dialogExampleSale, locale),
              })}
            </p>
          </div>
        </AdminDialog>
      )}

      {/* Dialog xác nhận Hoàn tác */}
      <AdminDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        icon={RotateCcw}
        title={t("editor.discardDialog.title")}
        description={t("editor.discardDialog.description")}
        footer={
          <>
            <button type="button" onClick={() => setConfirmDiscard(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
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

      {/* Dialog xác nhận Lưu / Công bố */}
      {confirmSaveMode && (
        <AdminDialog
          open
          onOpenChange={(open) => !save.isPending && !open && setConfirmSaveMode(null)}
          icon={Check}
          title={
            confirmSaveMode === "draft"
              ? t("editor.saveDialog.titleDraft")
              : !existing || state === "DRAFT"
                ? t("editor.saveDialog.titlePublish")
                : t("editor.saveDialog.titleSave")
          }
          description={t("editor.saveDialog.description", { name: draft.name.trim() })}
          footer={
            <>
              <button
                type="button"
                disabled={save.isPending}
                onClick={() => setConfirmSaveMode(null)}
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
                {save.isPending
                  ? t("editor.saving")
                  : confirmSaveMode === "draft"
                    ? t("editor.saveDraft")
                    : !existing || state === "DRAFT"
                      ? t("editor.publish")
                      : t("editor.save")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">
            {t("editor.saveDialog.summary", {
              offer: discountSummary,
              count: appliedRows.length,
            })}
          </p>
        </AdminDialog>
      )}

      {/* Dialog xác nhận Kết thúc sớm */}
      {confirmEnd && existing && (
        <AdminDialog
          open
          onOpenChange={(open) => !endEarly.isPending && setConfirmEnd(open)}
          icon={Flag}
          tone="danger"
          title={t("confirm.end.title", { name: existing.name })}
          description={t("confirm.end.description")}
          footer={
            <>
              <button
                type="button"
                disabled={endEarly.isPending}
                onClick={() => setConfirmEnd(false)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                disabled={endEarly.isPending}
                onClick={() => endEarly.mutate({ saleEventId: existing.id, name: existing.name })}
                className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
              >
                {t("confirm.end.action")}
              </button>
            </>
          }
        >
          <p className="text-sm text-[#3F3F46]">{t("confirm.end.body")}</p>
        </AdminDialog>
      )}
    </form>
  );
}

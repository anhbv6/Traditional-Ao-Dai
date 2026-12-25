"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, ExternalLink, Plus, ShoppingBag, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  MEASUREMENT_KEYS,
  MEASUREMENT_UNITS,
  PRODUCT_GROUP_TRAITS,
  THREE_POINT_KEYS,
  type MeasurementKey,
  type ProductGroup,
} from "@repo/shared/sizing";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_INPUT_CLASS,
  AdminConfirmDiscardDialog,
  AdminDialog,
  AdminFilterSelect,
  AdminInfoTip,
  AdminSwitch,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  type AdminProductCategory,
  type AdminProductMaterialOption,
  type AdminProductSizeChart,
} from "../../types/products.types";
import { type ProductFormState } from "../../utils/productEditorForm";
import {
  allowedSaleModes,
  groupAllowsCustom,
  SALE_MODE_ICONS,
  SALE_MODES,
  type SaleMode,
} from "../../utils/saleModes";
import { ProductSetItemsField } from "../editor/ProductSetItemsField";
import { ProductSizeChartDialog } from "./ProductSizeChartDialog";

export type ProductSaleModeDraft = Pick<
  ProductFormState,
  "saleMode" | "setItems" | "sizeChartId" | "isCustomFit" | "leadTimeDays" | "customMeasurementKeys"
>;

/** Chuẩn hóa thứ tự key khi clone để so sánh `dirty` chính xác */
function cloneSaleModeDraft(source: ProductSaleModeDraft): ProductSaleModeDraft {
  return {
    saleMode: source.saleMode,
    setItems: source.setItems.map((item) => ({
      label: item.label,
      labelEn: item.labelEn,
      quantity: item.quantity,
      materialId: item.materialId,
      materialColorId: item.materialColorId ?? null,
    })),
    sizeChartId: source.sizeChartId,
    isCustomFit: source.isCustomFit,
    leadTimeDays: source.leadTimeDays,
    customMeasurementKeys: [...source.customMeasurementKeys],
  };
}

const SAME_KEYS = (a: readonly MeasurementKey[], b: readonly MeasurementKey[]) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

/**
 * Dialog cấu hình Hình thức bán (`size="3xl"` rộng thoáng):
 * - Khối chọn 1 trong 3 thiết kế dạng thẻ editorial tối giản có nhịp rõ ràng, icon `ⓘ` đặt sát ngay sau tên hình thức.
 * - Một món / Theo bộ: chọn bảng size gọn trong 1 dropdown + tạo mới; nhận thêm may đo bằng `AdminSwitch`.
 * - May đo: thanh chuyển preset tách biệt (3 vòng cơ bản | Mặc định nhóm) và lưới chọn thông số kèm đơn vị đo (`cm`/`kg`).
 */
export function ProductSaleModeDialog({
  open,
  onOpenChange,
  initialValue,
  productName,
  category,
  group,
  materials,
  mainMaterialId,
  mainMaterialColorId,
  sizeCharts,
  onChartCreated,
  lang,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: ProductSaleModeDraft;
  productName: string;
  category: AdminProductCategory;
  group: ProductGroup;
  materials: AdminProductMaterialOption[];
  mainMaterialId: string | null;
  mainMaterialColorId?: string | null;
  sizeCharts: AdminProductSizeChart[];
  onChartCreated: (chart: AdminProductSizeChart) => void;
  lang: AdminContentLang;
  saving: boolean;
  onSave: (next: ProductSaleModeDraft) => Promise<boolean>;
}) {
  const t = useTranslations("AdminPage.products");
  const tSizing = useTranslations("AdminPage.sizing");

  const baseline = useMemo(() => cloneSaleModeDraft(initialValue), [initialValue]);
  const [draft, setDraft] = useState<ProductSaleModeDraft>(() => cloneSaleModeDraft(initialValue));
  const [createChartOpen, setCreateChartOpen] = useState(false);
  const [showExtraMeasurements, setShowExtraMeasurements] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);

  const traits = PRODUCT_GROUP_TRAITS[group];
  const allowedModes = allowedSaleModes(group);
  const customAllowed = groupAllowsCustom(group);
  const takesMeasurements = draft.saleMode === "CUSTOM" || draft.isCustomFit;

  const categoryChart = category.defaultSizeChartId
    ? (sizeCharts.find((c) => c.id === category.defaultSizeChartId) ?? null)
    : null;
  const sameGroupCharts = sizeCharts.filter((c) => c.group === group);
  const effectiveChartId = draft.sizeChartId || category.defaultSizeChartId;
  const effectiveChart = sizeCharts.find((c) => c.id === effectiveChartId) ?? null;

  const defaultKeys = traits.suggestedKeys;
  const activeMeasurementKeys: MeasurementKey[] =
    draft.customMeasurementKeys.length > 0 ? draft.customMeasurementKeys : [...defaultKeys];
  const extraKeys = MEASUREMENT_KEYS.filter((k) => !defaultKeys.includes(k) && k !== "footLength");
  const selectedExtraKeys = extraKeys.filter((k) => activeMeasurementKeys.includes(k));
  const sortedDefaultKeys = [...defaultKeys].sort(
    (a, b) => MEASUREMENT_KEYS.indexOf(a) - MEASUREMENT_KEYS.indexOf(b)
  );
  const isDefaultSelection =
    draft.customMeasurementKeys.length === 0 || SAME_KEYS(activeMeasurementKeys, sortedDefaultKeys);
  const isThreePointSelection =
    traits.threePointSet &&
    activeMeasurementKeys.length === THREE_POINT_KEYS.length &&
    THREE_POINT_KEYS.every((k) => activeMeasurementKeys.includes(k));

  const applyMeasurementKeys = (nextKeys: MeasurementKey[]) => {
    if (nextKeys.length === 0) return;
    const ordered = MEASUREMENT_KEYS.filter((k) => nextKeys.includes(k));
    const matchesDefault = SAME_KEYS(ordered, sortedDefaultKeys);
    setDraft((prev) => ({ ...prev, customMeasurementKeys: matchesDefault ? [] : ordered }));
  };

  const toggleMeasurementKey = (key: MeasurementKey) => {
    if (activeMeasurementKeys.includes(key)) {
      if (activeMeasurementKeys.length <= 1) return;
      applyMeasurementKeys(activeMeasurementKeys.filter((k) => k !== key));
    } else {
      applyMeasurementKeys([...activeMeasurementKeys, key]);
    }
  };

  const changeMode = (mode: SaleMode) =>
    setDraft((prev) => ({
      ...prev,
      saleMode: mode,
      isCustomFit: mode === "CUSTOM" ? true : prev.saleMode === "CUSTOM" ? false : prev.isCustomFit,
      setItems:
        mode === "SET" && prev.setItems.length === 0
          ? [
              { label: "Áo dài", labelEn: "Áo dài top", quantity: 1, materialId: null, materialColorId: null },
              { label: "Quần", labelEn: "Pants", quantity: 1, materialId: null, materialColorId: null },
            ]
          : prev.setItems,
    }));

  const handleOpenChange = (next: boolean) => {
    if (next || saving) return;
    if (dirty) {
      setConfirmClose(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSave = async () => {
    const ok = await onSave(draft);
    if (ok) onOpenChange(false);
  };

  const sizeChartSelectOptions = [
    ...(categoryChart
      ? [{ value: "", label: t("field.sizeChartDefaultOption", { name: categoryChart.name }) }]
      : [{ value: "", label: t("field.sizeChartSelectPlaceholder") }]),
    ...sameGroupCharts.filter((c) => c.id !== categoryChart?.id).map((c) => ({ value: c.id, label: c.name })),
  ];

  const modeHintText = (mode: SaleMode) =>
    mode === "SINGLE"
      ? t("hints.saleModeSingle")
      : mode === "SET"
        ? t("hints.saleModeSet")
        : t("hints.saleModeCustom");

  const unitLabel = (key: MeasurementKey) => {
    const unit = MEASUREMENT_UNITS[key];
    return unit === "year" ? "" : unit;
  };

  return (
    <>
      <AdminDialog
        open={open}
        onOpenChange={handleOpenChange}
        icon={ShoppingBag}
        title={t("sections.saleMode")}
        description={t("hints.saleMode")}
        size="3xl"
        bodyClassName="space-y-5"
        footer={
          <>
            {dirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDiscard(true)}
                className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
              >
                <Undo2 size={15} aria-hidden /> {t("editor.discard")}
              </button>
            )}
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {saving ? t("editor.saving") : t("editor.save")}
            </button>
          </>
        }
      >
        {/* 1. Chọn 1 trong 3 hình thức bán — thẻ editorial rộng thoáng, không viền kép, tooltip ⓘ đặt sát chữ */}
        <div
          role="radiogroup"
          aria-label={t("sections.saleMode")}
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {SALE_MODES.map((mode, index) => {
            const Icon = SALE_MODE_ICONS[mode];
            const enabled = allowedModes.includes(mode);
            const selected = draft.saleMode === mode;

            const card = (
              <div
                onClick={() => {
                  if (enabled) changeMode(mode);
                }}
                className={cn(
                  "group relative overflow-hidden rounded-xl border px-4 py-3.5 transition-all duration-200",
                  selected
                    ? "border-[#18181B] bg-white shadow-[0_8px_20px_-14px_rgba(9,9,11,0.35)]"
                    : enabled
                      ? "cursor-pointer border-[#E4E4E7] bg-[#FAFAFA]/75 hover:border-[#D4D4D8] hover:bg-white"
                      : "cursor-not-allowed border-[#E4E4E7] bg-[#FAFAFA]/50 opacity-45"
                )}
              >
                {/* Vạch nhấn mảnh phía trên khi đang chọn */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-0 top-0 h-[2.5px] transition-opacity duration-200",
                    selected ? "bg-[#18181B] opacity-100" : "opacity-0"
                  )}
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#71717A]">
                    <Icon
                      size={16}
                      aria-hidden
                      className={cn("transition-colors", selected ? "text-[#09090B]" : "group-hover:text-[#3F3F46]")}
                    />
                    <span className="font-mono text-2xs tabular-nums text-[#A1A1AA]">0{index + 1}</span>
                  </div>

                  {selected && (
                    <span
                      aria-hidden
                      className="grid size-4.5 place-items-center rounded-full bg-[#18181B] text-white"
                    >
                      <Check size={11} strokeWidth={2.75} />
                    </span>
                  )}
                </div>

                {/* Tên hình thức + icon tooltip ⓘ đặt sát ngay cạnh chữ */}
                <div className="mt-3 flex items-center gap-1">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!enabled}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (enabled) changeMode(mode);
                    }}
                    className={cn(
                      "text-left text-sm font-semibold tracking-tight outline-none focus-visible:underline",
                      selected ? "text-[#09090B]" : "text-[#3F3F46] group-hover:text-[#09090B]",
                      enabled ? "cursor-pointer" : "cursor-not-allowed"
                    )}
                  >
                    {t(`mode.${mode}.label`)}
                  </button>
                  {enabled && (
                    <span onClick={(event) => event.stopPropagation()}>
                      <AdminInfoTip content={modeHintText(mode)} popupClassName="max-w-[260px]" />
                    </span>
                  )}
                </div>
              </div>
            );

            return enabled ? (
              <div key={mode} className="min-w-0">
                {card}
              </div>
            ) : (
              <AdminTooltip
                key={mode}
                content={t("mode.notAllowedFor", { group: tSizing(`group.${group}`) })}
              >
                <div className="min-w-0">{card}</div>
              </AdminTooltip>
            );
          })}
        </div>

        {/* 2. Cấu hình chi tiết theo đúng hình thức đang chọn */}
        <div className="space-y-5 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]/60 p-4 sm:p-5">
          {/* A. Danh sách món cấu thành (chỉ khi chọn Theo bộ) */}
          {draft.saleMode === "SET" && (
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#09090B]">{t("set.title")}</h3>
              <ProductSetItemsField
                items={draft.setItems}
                onChange={(setItems) => setDraft((prev) => ({ ...prev, setItems }))}
                materials={materials}
                lang={lang}
                inputClassName={ADMIN_INPUT_CLASS}
                mainMaterialId={mainMaterialId}
                mainMaterialColorId={mainMaterialColorId}
              />
              {draft.setItems.length < 2 && <p className="mt-2 text-xs text-amber-700">{t("set.min")}</p>}
            </div>
          )}

          {/* B. Bảng size áp dụng — gọn 1 dropdown thống nhất + tạo mới + preview dải size */}
          {draft.saleMode !== "CUSTOM" && traits.sizing !== "NONE" && (
            <div className={cn(draft.saleMode === "SET" && "border-t border-dashed border-[#E4E4E7] pt-4")}>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <h3 className="text-sm font-semibold text-[#09090B]">{t("field.sizeChart")}</h3>
                  <AdminInfoTip content={t("hints.sizeChart")} />
                </div>
                {effectiveChart && (
                  <Link
                    href={`/admin/catalog/size-charts/${effectiveChart.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#71717A] transition-colors hover:text-[#09090B] hover:underline"
                  >
                    <span>{t("field.sizeChartDetailLink")}</span>
                    <ExternalLink size={11} aria-hidden />
                  </Link>
                )}
              </div>

              {!effectiveChart && (
                <p className="mb-2.5 flex items-center gap-1.5 text-xs text-amber-700">
                  <AlertTriangle size={13} className="shrink-0" aria-hidden />
                  <span>{t("field.sizeChartUnassignedWarning", { name: category.name })}</span>
                </p>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <AdminFilterSelect
                    value={draft.sizeChartId || ""}
                    options={sizeChartSelectOptions}
                    onChange={(sizeChartId) => setDraft((prev) => ({ ...prev, sizeChartId }))}
                    className="h-10 w-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCreateChartOpen(true)}
                  className={cn(ADMIN_DIALOG_SECONDARY_BUTTON_CLASS, "h-10 shrink-0")}
                >
                  <Plus size={14} aria-hidden />
                  <span>{t("field.sizeChartCreateNew")}</span>
                </button>
              </div>

              {effectiveChart && effectiveChart.sizeLabels.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[#71717A]">
                    {!draft.sizeChartId && categoryChart
                      ? t("field.sizeChartFromCategory", { name: category.name })
                      : t("sku.sizes")}
                    :
                  </span>
                  {effectiveChart.sizeLabels.map((s) => (
                    <span
                      key={s}
                      className="rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-2xs font-medium text-[#18181B]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* C. Công tắc AdminSwitch: Nhận thêm may đo theo số đo */}
          {draft.saleMode !== "CUSTOM" && customAllowed && (
            <div
              className={cn(
                "flex items-start justify-between gap-4",
                (draft.saleMode === "SET" || traits.sizing !== "NONE") &&
                  "border-t border-dashed border-[#E4E4E7] pt-4"
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#09090B]">{t("field.isCustomFit")}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("hints.isCustomFit")}</p>
              </div>
              <AdminSwitch
                checked={draft.isCustomFit}
                onChange={(isCustomFit) => setDraft((prev) => ({ ...prev, isCustomFit }))}
                label={t("field.isCustomFit")}
                className="mt-0.5"
              />
            </div>
          )}

          {/* D. Cấu hình chọn số đo khách phải gửi (preset dạng thanh chuyển nền sáng, lưới số đo dạng checklist đo may) */}
          {takesMeasurements && traits.customMeasurement && (
            <div
              className={cn(
                "space-y-4",
                draft.saleMode !== "CUSTOM" && "border-t border-dashed border-[#E4E4E7] pt-4"
              )}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-semibold text-[#09090B]">{t("custom.measurements")}</span>
                    <AdminInfoTip content={t("hints.customMeasurements")} />
                  </div>

                  {/* Thanh chuyển preset nền xám / tab trắng nâng — tách biệt hoàn toàn với lưới số đo bên dưới */}
                  <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 text-xs">
                    {traits.threePointSet && (
                      <button
                        type="button"
                        onClick={() => applyMeasurementKeys([...THREE_POINT_KEYS])}
                        className={cn(
                          "cursor-pointer rounded-md px-2.5 py-1 font-medium transition-all",
                          isThreePointSelection
                            ? "bg-white text-[#09090B] shadow-2xs"
                            : "text-[#71717A] hover:text-[#09090B]"
                        )}
                      >
                        {t("custom.presetThreePoint")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, customMeasurementKeys: [] }))}
                      className={cn(
                        "cursor-pointer rounded-md px-2.5 py-1 font-medium transition-all",
                        isDefaultSelection
                          ? "bg-white text-[#09090B] shadow-2xs"
                          : "text-[#71717A] hover:text-[#09090B]"
                      )}
                    >
                      {t("custom.presetDefault")}
                    </button>
                  </div>
                </div>

                {/* Lưới chọn thông số kiểu phiếu số đo may đo: ô check vuông + tên thông số + đơn vị cm/kg */}
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {[...defaultKeys, ...selectedExtraKeys].map((key) => {
                    const checked = activeMeasurementKeys.includes(key);
                    const isLastOne = checked && activeMeasurementKeys.length === 1;
                    const unit = unitLabel(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={checked}
                        disabled={isLastOne}
                        onClick={() => toggleMeasurementKey(key)}
                        className={cn(
                          "flex h-9.5 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition-all disabled:cursor-not-allowed",
                          checked
                            ? "border-[#18181B]/35 bg-white font-medium text-[#09090B] shadow-2xs"
                            : "border-dashed border-[#D4D4D8] bg-transparent text-[#71717A] hover:border-[#A1A1AA] hover:bg-white/60 hover:text-[#3F3F46]"
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors",
                            checked
                              ? "border-[#18181B] bg-[#18181B] text-white"
                              : "border-[#D4D4D8] bg-white"
                          )}
                        >
                          {checked && <Check size={10} strokeWidth={3} />}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{tSizing(`measurement.${key}`)}</span>
                        {unit && (
                          <span className="shrink-0 font-mono text-2xs text-[#A1A1AA]">{unit}</span>
                        )}
                      </button>
                    );
                  })}

                  {extraKeys.length > selectedExtraKeys.length && (
                    <button
                      type="button"
                      onClick={() => setShowExtraMeasurements((v) => !v)}
                      className="flex h-9.5 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#D4D4D8] bg-white/50 px-2.5 text-xs font-medium text-[#71717A] transition-colors hover:border-[#18181B] hover:bg-white hover:text-[#09090B]"
                    >
                      <Plus size={12} aria-hidden />
                      <span className="truncate">{showExtraMeasurements ? t("custom.hideMore") : t("custom.addMore")}</span>
                    </button>
                  )}
                </div>

                {/* Khay mở rộng các thông số phụ ngoài bộ gợi ý nhóm hàng */}
                {showExtraMeasurements && extraKeys.length > selectedExtraKeys.length && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg border border-dashed border-[#E4E4E7] bg-white p-2.5 sm:grid-cols-3 lg:grid-cols-4">
                    {extraKeys
                      .filter((k) => !activeMeasurementKeys.includes(k))
                      .map((key) => {
                        const unit = unitLabel(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleMeasurementKey(key)}
                            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 text-xs text-[#52525B] transition-colors hover:border-[#18181B] hover:bg-white hover:text-[#09090B]"
                          >
                            <Plus size={11} className="shrink-0 text-[#71717A]" aria-hidden />
                            <span className="min-w-0 flex-1 truncate text-left">{tSizing(`measurement.${key}`)}</span>
                            {unit && <span className="shrink-0 font-mono text-2xs text-[#A1A1AA]">{unit}</span>}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              <div className="w-44">
                <AdminTextField
                  type="number"
                  label={t("field.leadTimeDays")}
                  hint={t("hints.leadTimeReason")}
                  min={1}
                  max={180}
                  value={draft.leadTimeDays === null ? "" : String(draft.leadTimeDays)}
                  onValueChange={(value) =>
                    setDraft((prev) => ({
                      ...prev,
                      leadTimeDays: value === "" ? null : Math.max(1, Math.min(180, Math.round(Number(value)))),
                    }))
                  }
                  placeholder={t("placeholders.leadTimeDays")}
                  suffix={<span className="text-xs text-[#71717A]">{t("custom.days")}</span>}
                  inputClassName="bg-white font-mono tabular-nums"
                />
              </div>
            </div>
          )}
        </div>
      </AdminDialog>

      {createChartOpen && (
        <ProductSizeChartDialog
          group={group}
          defaultName={`${productName || t("field.name")} - ${t("sizeChartDefaultSuffix")}`}
          onClose={() => setCreateChartOpen(false)}
          onCreated={(newChart) => {
            onChartCreated(newChart);
            setDraft((prev) => ({ ...prev, sizeChartId: newChart.id }));
          }}
        />
      )}

      <AdminConfirmDiscardDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        onConfirm={() => setDraft(cloneSaleModeDraft(initialValue))}
      />
      <AdminConfirmDiscardDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => onOpenChange(false)}
      />
    </>
  );
}

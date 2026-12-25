"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, ArrowRightLeft, Minus, Plus, TriangleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { ORDER_CODE_REGEX, normalizeOrderCode } from "@repo/shared/orders";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminField,
  AdminInfoTip,
  AdminTextArea,
  AdminTextField,
} from "@/features/admin/core/ui";
import {
  FABRIC_MOVEMENT_TYPES,
  type AdminFabricRoll,
  type FabricMaterialOption,
  type FabricMovementInput,
  type FabricMovementType,
} from "../../types/fabrics.types";
import { applyMovement, parseMeters, roundMeters, topsLeft } from "../../utils/fabricStock";
import { MOVEMENT_ICONS } from "../../utils/movementIcons";

interface FabricMovementDialogProps {
  roll: AdminFabricRoll;
  material: FabricMaterialOption | undefined;
  hex: string | null;
  initialType: FabricMovementType;
  now: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: FabricMovementInput) => void;
}

const STEP_METERS = 0.5;

/**
 * Dialog điều chỉnh tồn kho cây vải theo bố cục phiếu đối chiếu Trước → Biến động → Sau:
 * - Thanh chọn chế độ 1 dòng dạng segmented pill (Cắt may · Nhập thêm · Hao hụt · Kiểm kê)
 * - Khối cân đối số mét trực tiếp kèm thanh so sánh 2 lớp (trước & sau điều chỉnh)
 * - Ô nhập số mét dạng stepper (- / + 0,5 m) kèm nút điền nhanh định mức khi Cắt may
 */
export function FabricMovementDialog({
  roll,
  material,
  initialType,
  now: _now,
  onOpenChange,
  onSubmit,
}: FabricMovementDialogProps) {
  const t = useTranslations("AdminPage.fabrics");
  const format = useFormatter();
  const [type, setType] = useState<FabricMovementType>(initialType);
  const [metersRaw, setMetersRaw] = useState("");
  const [orderCode, setOrderCode] = useState("");
  const [note, setNote] = useState("");

  const meters = parseMeters(metersRaw);
  const fmt = (value: number) => format.number(value, { maximumFractionDigits: 2 });
  const after = meters === null ? null : applyMovement(roll.remainingMeters, type, meters);
  const delta = after === null ? null : roundMeters(after - roll.remainingMeters);
  const normalizedOrder = orderCode.trim() ? normalizeOrderCode(orderCode) : "";

  // Lỗi chỉ hiện khi đã gõ — nút lưu vẫn khóa khi chưa nhập
  const meterError =
    metersRaw.trim() === ""
      ? null
      : meters === null || meters < 0 || (type !== "ADJUST" && meters === 0)
        ? t("movement.errors.invalid")
        : after !== null && after < 0
          ? t("movement.errors.exceeds", { remaining: fmt(roll.remainingMeters) })
          : null;
  const orderError = normalizedOrder && !ORDER_CODE_REGEX.test(normalizedOrder) ? t("movement.errors.orderCode") : null;
  const canSubmit = meters !== null && after !== null && !meterError && !orderError;

  const crossesThreshold =
    after !== null && !meterError && roll.remainingMeters >= roll.lowStockThreshold && after < roll.lowStockThreshold;

  const currentTops = topsLeft(roll.remainingMeters, material?.metersPerTop ?? null);
  const afterTops = after !== null && !meterError ? topsLeft(Math.max(after, 0), material?.metersPerTop ?? null) : null;

  const presets =
    type === "CUT" && material?.metersPerTop
      ? [
          { key: "top", label: t("movement.presetTop"), value: material.metersPerTop },
          ...(material.metersPerPants
            ? [
                {
                  key: "set",
                  label: t("movement.presetSet"),
                  value: roundMeters(material.metersPerTop + material.metersPerPants),
                },
              ]
            : []),
        ]
      : [];

  const scale = Math.max(roll.receivedMeters, roll.remainingMeters, after ?? 0, roll.lowStockThreshold, 1);
  const pct = (value: number) => `${Math.min(100, Math.max(0, (value / scale) * 100))}%`;

  const stepMeters = (direction: -1 | 1) => {
    const base = meters ?? (type === "ADJUST" ? roll.remainingMeters : 0);
    const maxAllowed = type === "CUT" || type === "WASTE" ? roll.remainingMeters : 10_000;
    const next = roundMeters(Math.min(maxAllowed, Math.max(0, base + direction * STEP_METERS)));
    setMetersRaw(next === 0 && type !== "ADJUST" ? "" : String(next));
  };

  const canDecrease = (meters ?? (type === "ADJUST" ? roll.remainingMeters : 0)) > 0;
  const canIncrease =
    type === "CUT" || type === "WASTE" ? (meters ?? 0) < roll.remainingMeters : (meters ?? 0) < 10_000;

  const modeSubLabel =
    type === "CUT"
      ? t("movement.signCut")
      : type === "RESTOCK"
        ? t("movement.signRestock")
        : type === "WASTE"
          ? t("movement.signWaste")
          : t("movement.signAdjust");

  const afterToneClass =
    after === null || meterError
      ? "text-[#A1A1AA]"
      : after <= 0
        ? "text-rose-600"
        : after < roll.lowStockThreshold
          ? "text-amber-700"
          : type === "RESTOCK" || (delta !== null && delta > 0)
            ? "text-emerald-700"
            : "text-[#09090B]";

  const afterBarClass =
    after === null || meterError
      ? "bg-[#3F3F46]"
      : after <= 0
        ? "bg-rose-500"
        : after < roll.lowStockThreshold
          ? "bg-amber-500"
          : delta !== null && delta > 0
            ? "bg-emerald-600"
            : "bg-[#18181B]";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit || meters === null) return;
    onSubmit({
      type,
      meters,
      orderCode: type === "CUT" && normalizedOrder ? normalizedOrder : null,
      note: note.trim() || null,
    });
  };

  return (
    <AdminDialog
      open
      onOpenChange={onOpenChange}
      icon={ArrowRightLeft}
      title={t("movement.title")}
      description={
        <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-[#71717A]">
          <span className="font-mono font-medium text-[#09090B]">{roll.code}</span>
          <span aria-hidden>·</span>
          <span>{roll.name}</span>
        </span>
      }
      size="xl"
      onSubmit={handleSubmit}
      footer={
        <>
          <p className="mr-auto hidden font-mono text-xs tabular-nums text-[#71717A] sm:block">
            {after !== null && !meterError && delta !== null ? (
              <>
                <span className={delta > 0 ? "font-semibold text-emerald-700" : "font-semibold text-[#09090B]"}>
                  {delta > 0 ? "+" : delta < 0 ? "−" : "±"}
                  {fmt(Math.abs(delta))} m
                </span>
                <span className="mx-1.5 text-[#D4D4D8]">→</span>
                <span>{t("column.balanceShort", { amount: fmt(Math.max(after, 0)) })}</span>
              </>
            ) : (
              <span>
                {t("detail.threshold")}: {fmt(roll.lowStockThreshold)} m
              </span>
            )}
          </p>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={!canSubmit} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {t(`movement.submit.${type}`)}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* 1. Thanh chọn thao tác 1 hàng gọn gàng (segmented pill) */}
        <div
          role="radiogroup"
          aria-label={t("movement.field.type")}
          className="grid grid-cols-2 gap-1 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-1 sm:grid-cols-4"
        >
          {FABRIC_MOVEMENT_TYPES.map((moveType) => {
            const isSelected = type === moveType;
            const Icon = MOVEMENT_ICONS[moveType];
            return (
              <button
                key={moveType}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  setType(moveType);
                  setMetersRaw("");
                }}
                className={cn(
                  "flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#18181B]/20",
                  isSelected
                    ? "bg-white font-semibold text-[#09090B] shadow-xs"
                    : "font-medium text-[#71717A] hover:bg-white/60 hover:text-[#09090B]"
                )}
              >
                <Icon size={14} className={isSelected ? "text-[#09090B]" : "text-[#71717A]"} aria-hidden />
                <span>{t(`movementType.${moveType}`)}</span>
              </button>
            );
          })}
        </div>

        {/* 2. Phiếu đối chiếu số lượng Trước → Biến động → Sau điều chỉnh */}
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 py-3.5 sm:px-5">
            {/* Hiện có */}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#71717A]">{t("movement.currentStock")}</p>
              <p className="mt-1 font-mono text-lg font-semibold leading-none tabular-nums text-[#09090B]">
                {fmt(roll.remainingMeters)}
                <span className="ml-0.5 text-xs font-normal text-[#71717A]">m</span>
              </p>
              <p className="mt-1 truncate text-[11px] text-[#71717A]">
                {currentTops === null ? t("noYield") : t("topsLeft", { count: currentTops })}
              </p>
            </div>

            <ArrowRight size={14} className="shrink-0 text-[#D4D4D8]" aria-hidden />

            {/* Biến động */}
            <div className="min-w-0 text-center">
              <p className="text-[11px] font-medium text-[#71717A]">{t("column.delta")}</p>
              <p
                className={cn(
                  "mt-1 font-mono text-lg font-semibold leading-none tabular-nums",
                  delta === null || meterError
                    ? "text-[#D4D4D8]"
                    : delta > 0
                      ? "text-emerald-700"
                      : delta < 0
                        ? "text-[#09090B]"
                        : "text-[#71717A]"
                )}
              >
                {delta !== null && !meterError ? (
                  <>
                    {delta > 0 ? "+" : delta < 0 ? "−" : "±"}
                    {fmt(Math.abs(delta))}
                    <span className="ml-0.5 text-xs font-normal text-[#71717A]">m</span>
                  </>
                ) : (
                  "—"
                )}
              </p>
              <p className="mt-1 truncate text-[11px] text-[#A1A1AA]">{modeSubLabel}</p>
            </div>

            <ArrowRight size={14} className="shrink-0 text-[#D4D4D8]" aria-hidden />

            {/* Sau khi ghi */}
            <div className="min-w-0 text-right">
              <p className="text-[11px] font-medium text-[#71717A]">{t("movement.preview")}</p>
              <p className={cn("mt-1 font-mono text-lg font-semibold leading-none tabular-nums", afterToneClass)}>
                {after !== null && !meterError ? (
                  <>
                    {fmt(Math.max(after, 0))}
                    <span className="ml-0.5 text-xs font-normal text-[#71717A]">m</span>
                  </>
                ) : (
                  <>
                    {fmt(roll.remainingMeters)}
                    <span className="ml-0.5 text-xs font-normal text-[#A1A1AA]">m</span>
                  </>
                )}
              </p>
              <p className="mt-1 truncate text-[11px] text-[#71717A]">
                {afterTops !== null
                  ? t("topsLeft", { count: afterTops })
                  : currentTops === null
                    ? t("noYield")
                    : t("topsLeft", { count: currentTops })}
              </p>
            </div>
          </div>

          {/* Thanh so sánh 2 lớp gọn sát đáy thẻ */}
          <div className="relative h-1.5 w-full bg-[#E4E4E7]/80" aria-hidden>
            {/* Mốc tồn hiện có (lớp mờ để thấy phần bị trừ khi cắt) */}
            <div
              className="absolute inset-y-0 left-0 bg-[#A1A1AA]/45 transition-[width] duration-200"
              style={{ width: pct(roll.remainingMeters) }}
            />
            {/* Mốc tồn sau điều chỉnh */}
            <div
              className={cn("absolute inset-y-0 left-0 transition-[width,background-color] duration-200", afterBarClass)}
              style={{ width: pct(after !== null && !meterError ? Math.max(after, 0) : roll.remainingMeters) }}
            />
            {/* Vạch ngưỡng cảnh báo */}
            <span
              className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#09090B]"
              style={{ left: pct(roll.lowStockThreshold) }}
            />
          </div>
        </div>

        {crossesThreshold && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-800">
            <TriangleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              {after !== null && after <= 0
                ? t("movement.warnOut")
                : t("movement.warnLow", { threshold: fmt(roll.lowStockThreshold) })}
            </span>
          </p>
        )}

        {/* 3. Ô nhập số mét dạng stepper (- / + 0,5 m) kèm nút điền nhanh định mức khi Cắt may */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="fabric-movement-meters"
              className="flex items-center gap-1.5 text-sm font-medium text-[#3F3F46]"
            >
              <span>
                {type === "ADJUST" ? t("movement.field.measured") : t("movement.field.meters")}
                <span aria-hidden className="ml-0.5 text-rose-600">
                  *
                </span>
              </span>
              <AdminInfoTip content={t(`movement.hint.${type}`)} />
            </label>

            {presets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setMetersRaw(String(preset.value))}
                    className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2 text-2xs font-medium text-[#3F3F46] transition-colors hover:border-[#18181B] hover:text-[#09090B]"
                  >
                    <span>{preset.label}</span>
                    <span className="font-mono tabular-nums text-[#71717A]">{fmt(preset.value)}m</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <AdminField label={<span className="sr-only">{t("movement.field.meters")}</span>} error={meterError ?? undefined} className="space-y-1.5 [&>div:first-child]:hidden">
            <div
              className={cn(
                "flex h-11 w-full items-center overflow-hidden rounded-xl border bg-white transition-[border-color,box-shadow] duration-200 focus-within:ring-2",
                meterError
                  ? "border-rose-500 focus-within:border-rose-500 focus-within:ring-rose-500/10"
                  : "border-[#E4E4E7] hover:border-[#D4D4D8] focus-within:border-[#18181B] focus-within:ring-[#18181B]/8"
              )}
            >
              <button
                type="button"
                disabled={!canDecrease}
                onClick={() => stepMeters(-1)}
                aria-label={t("movement.decrease")}
                className="grid h-full w-11 shrink-0 cursor-pointer place-items-center border-r border-[#F4F4F5] text-[#52525B] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
              >
                <Minus size={15} aria-hidden />
              </button>
              <div className="relative flex h-full min-w-0 flex-1 items-center">
                <input
                  id="fabric-movement-meters"
                  autoFocus
                  value={metersRaw}
                  onChange={(event) => setMetersRaw(event.target.value.replace(/[^0-9.,]/g, ""))}
                  inputMode="decimal"
                  aria-invalid={Boolean(meterError) || undefined}
                  placeholder={t("movement.placeholder.meters")}
                  className="h-full w-full bg-transparent px-3 text-center font-mono text-base font-semibold tabular-nums text-[#09090B] outline-none placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-[#A1A1AA]"
                />
                <span className="pointer-events-none pr-3 font-mono text-xs text-[#A1A1AA]">m</span>
              </div>
              <button
                type="button"
                disabled={!canIncrease}
                onClick={() => stepMeters(1)}
                aria-label={t("movement.increase")}
                className="grid h-full w-11 shrink-0 cursor-pointer place-items-center border-l border-[#F4F4F5] text-[#52525B] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
              >
                <Plus size={15} aria-hidden />
              </button>
            </div>
          </AdminField>
        </div>

        {/* 4. Mã đơn hàng (khi Cắt may) & Ghi chú */}
        {type === "CUT" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminTextField
              label={t("movement.field.orderCode")}
              hint={t("movement.hint.orderCode")}
              value={orderCode}
              onValueChange={(value) => setOrderCode(value.toUpperCase())}
              placeholder="TC-2611-XXXX"
              error={orderError ?? undefined}
              inputClassName="font-mono uppercase"
            />
            <AdminTextField
              label={t("movement.field.note")}
              value={note}
              onValueChange={setNote}
              placeholder={t("movement.placeholder.noteCUT")}
            />
          </div>
        ) : (
          <AdminTextArea
            label={t("movement.field.note")}
            value={note}
            onValueChange={setNote}
            rows={2}
            autoResize={false}
            textareaClassName="h-20 resize-none"
            placeholder={t(`movement.placeholder.note${type}`)}
          />
        )}
      </div>
    </AdminDialog>
  );
}

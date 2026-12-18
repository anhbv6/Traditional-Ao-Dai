"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ClipboardCheck, Minus, PackagePlus, Plus, RotateCcw, ShoppingBag, TriangleAlert, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PRODUCT_GROUP_TRAITS } from "@repo/shared/sizing";
import { useNotify } from "@/hooks/useNotify";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
} from "@/features/admin/core/ui";
import { adjustProductStockAction } from "../../actions/inventory.actions";
import { MAX_SKU_STOCK, STOCK_ADJUST_REASONS, type AdminSkuProduct, type StockAdjustReason } from "../../types/inventory.types";
import { REASON_MODE, applyStockInput, colorKey, colorRows, parseUnits, sortSizes } from "../../utils/skuStock";
import { ColorDot, useSizeLabel } from "../shared/SkuParts";

const STALE_ERRORS = new Set([
  "INVENTORY_INSUFFICIENT_STOCK",
  "INVENTORY_STOCK_CONFLICT",
  "INVENTORY_MAX_EXCEEDED",
  "INVENTORY_VARIANT_NOT_FOUND",
]);

const REASON_ICONS: Record<StockAdjustReason, LucideIcon> = {
  RECEIVED: PackagePlus,
  SOLD_IN_STORE: ShoppingBag,
  RETURNED: RotateCcw,
  DAMAGED: TriangleAlert,
  STOCKTAKE: ClipboardCheck,
};

interface StockAdjustDialogProps {
  product: AdminSkuProduct;
  sizeOrder: string[];
  initialReason: StockAdjustReason;
  onOpenChange: (open: boolean) => void;
  /** Gọi khi lưu xong với tồn mới của các SKU đã đổi */
  onSaved: (updated: { id: string; stock: number; updatedAt: string }[]) => void;
}

/**
 * Điều chỉnh tồn một sản phẩm bằng ma trận màu × size — đồng bộ kiểu chọn thao tác với dialog kho vải.
 * Nhập hàng / khách trả = cộng thêm, bán tại tiệm / hỏng = trừ đi, kiểm kê = số đếm thực tế.
 */
export function StockAdjustDialog({ product, sizeOrder, initialReason, onOpenChange, onSaved }: StockAdjustDialogProps) {
  const t = useTranslations("AdminPage.inventory");
  const locale = useLocale();
  const notify = useNotify();
  const router = useRouter();
  const sizeLabel = useSizeLabel();
  const [reason, setReason] = useState<StockAdjustReason>(initialReason);
  const [values, setValues] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");

  const mode = REASON_MODE[reason];
  const unit = PRODUCT_GROUP_TRAITS[product.group].sellUnit === "METER" ? "METER" : "PIECE";
  const sizes = sortSizes(
    product.variants.map((variant) => variant.size),
    sizeOrder
  );
  const colors = colorRows(product);
  const variantAt = (key: string, size: string) =>
    product.variants.find((variant) => colorKey(variant) === key && variant.size === size);
  const currentStock = (variant: AdminSkuProduct["variants"][number]) => mode === "SET" ? variant.stock + variant.reservedStock : variant.stock;

  const changes = product.variants.flatMap((variant) => {
    const raw = values[variant.id] ?? "";
    const parsed = parseUnits(raw);
    const current = currentStock(variant);
    const next = applyStockInput(current, reason, parsed);
    return parsed === null || next === null || next === current
      ? []
      : [{ variant, units: parsed, next, negative: next < (mode === "SET" ? variant.reservedStock : 0), tooLarge: next > MAX_SKU_STOCK }];
  });
  const invalidCells = product.variants.filter((variant) => (values[variant.id] ?? "").trim() && parseUnits(values[variant.id]) === null);
  const hasTooLarge = changes.some((change) => change.tooLarge);
  const hasNegative = invalidCells.length > 0 || changes.some((change) => change.negative);
  const hasError = hasNegative || hasTooLarge;
  const netDelta = changes.reduce((sum, change) => sum + change.next - currentStock(change.variant), 0);

  const mutation = useMutation({
    mutationFn: () =>
      adjustProductStockAction({
        productId: product.id,
        reason,
        note: note.trim() || undefined,
        changes: changes.map((change) => ({
          variantId: change.variant.id,
          units: change.units,
          ...(mode === "SET" ? { expectedStock: change.variant.stock, expectedReservedStock: change.variant.reservedStock } : {}),
        })),
      }),
    onSuccess: (res) => {
      if (!res.success) {
        notify.error(res.error, "INVENTORY_UPDATE_FAILED");
        if (STALE_ERRORS.has(res.error)) router.refresh();
        return;
      }
      notify.success(t("adjust.saved", { count: res.data.length || changes.length }));
      onSaved(res.data);
    },
    onError: () => notify.error("INVENTORY_UPDATE_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (changes.length === 0 || hasError) return;
    mutation.mutate();
  };

  const stepCell = (variant: AdminSkuProduct["variants"][number], delta: -1 | 1) => {
    const parsed = parseUnits(values[variant.id] ?? "");
    const base = mode === "SET" ? (parsed ?? currentStock(variant)) : (parsed ?? 0);
    const nextVal = Math.max(0, base + delta);
    const nextRaw = mode === "SET" ? (nextVal === currentStock(variant) ? "" : String(nextVal)) : nextVal === 0 ? "" : String(nextVal);
    setValues((prev) => ({ ...prev, [variant.id]: nextRaw }));
  };

  const productName = locale === "en" && product.nameEn ? product.nameEn : product.name;
  const categoryName = locale === "en" && product.categoryNameEn ? product.categoryNameEn : product.categoryName;

  return (
    <AdminDialog
      open
      onOpenChange={onOpenChange}
      title={t("adjust.title")}
      description={
        <span className="inline-flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
          <span className="font-mono font-medium text-[#09090B]">{product.code}</span>
          <span>·</span>
          <span>{productName}</span>
          <span>·</span>
          <span>{categoryName}</span>
        </span>
      }
      size="2xl"
      onSubmit={handleSubmit}
      footer={
        <>
          <p className="mr-auto text-xs text-[#71717A]">
            {changes.length === 0
              ? t("adjust.noChanges")
              : t("adjust.summary", { count: changes.length, delta: `${netDelta > 0 ? "+" : netDelta < 0 ? "−" : "±"}${Math.abs(netDelta)}` })}
          </p>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={changes.length === 0 || hasError || mutation.isPending}
            className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {mutation.isPending ? t("processing") : t("adjust.submit")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Khối chọn loại điều chỉnh — đồng bộ kiểu nút lưới với màn Số lượng vải */}
        <div>
          <label className="mb-2 block text-xs font-semibold text-[#09090B]">{t("adjust.reasonLabel")}</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STOCK_ADJUST_REASONS.map((value) => {
              const isSelected = reason === value;
              const Icon = REASON_ICONS[value];
              const reasonMode = REASON_MODE[value];
              const signLabel =
                reasonMode === "ADD"
                  ? t("adjust.signAdd")
                  : reasonMode === "SUBTRACT"
                    ? t("adjust.signSubtract")
                    : t("adjust.signSet");

              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setReason(value);
                    setValues({});
                  }}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-all",
                    isSelected
                      ? "border-[#18181B] bg-[#18181B] font-medium text-white shadow-xs"
                      : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <Icon size={14} className={isSelected ? "text-white" : "text-[#71717A]"} />
                    <span className="text-xs">{t(`reason.${value}`)}</span>
                  </div>
                  <span className={cn("font-mono text-2xs", isSelected ? "text-zinc-300" : "text-[#A1A1AA]")}>
                    {signLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ma trận màu × size — gọn, cột màu dính trái để cuộn ngang trên màn nhỏ */}
        <div className="overflow-x-auto rounded-xl border border-[#E4E4E7]">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-[#FAFAFA]/80">
                <th className="sticky left-0 z-10 border-b border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-left text-xs font-medium text-[#71717A]">
                  {t("adjust.color")}
                </th>
                {sizes.map((size) => (
                  <th key={size} className="border-b border-dashed border-[#E4E4E7] px-2 py-2 text-center text-xs font-semibold text-[#3F3F46]">
                    {sizeLabel(size)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {colors.map((color, rowIndex) => (
                <tr key={color.key}>
                  <th
                    scope="row"
                    className={cn(
                      "sticky left-0 z-10 bg-white px-3 py-2 text-left text-xs font-medium text-[#09090B]",
                      rowIndex < colors.length - 1 && "border-b border-dashed border-[#E4E4E7]"
                    )}
                  >
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <ColorDot hex={color.hex} />
                      {color.name ?? t("noColor")}
                    </span>
                  </th>
                  {sizes.map((size) => {
                    const variant = variantAt(color.key, size);
                    const cellBorder = rowIndex < colors.length - 1 && "border-b border-dashed border-[#E4E4E7]";
                    if (!variant) {
                      return (
                        <td key={size} className={cn("px-1.5 py-2 text-center text-xs text-[#D4D4D8]", cellBorder)}>
                          —
                        </td>
                      );
                    }
                    const raw = values[variant.id] ?? "";
                    const parsed = parseUnits(raw);
                    const current = currentStock(variant);
                    const next = applyStockInput(current, reason, parsed);
                    const invalid =
                      (raw.trim() !== "" && parsed === null) ||
                      (next !== null && (next < (mode === "SET" ? variant.reservedStock : 0) || next > MAX_SKU_STOCK));
                    const currentInput = mode === "SET" ? (parsed ?? current) : (parsed ?? 0);
                    const canDecrease = currentInput > 0;
                    const canIncrease =
                      mode === "SUBTRACT"
                        ? variant.stock - currentInput > 0
                        : mode === "ADD"
                          ? variant.stock + currentInput < MAX_SKU_STOCK
                          : currentInput < MAX_SKU_STOCK;

                    return (
                      <td key={size} className={cn("px-1.5 py-2 text-center align-top", cellBorder)}>
                        <div
                          className={cn(
                            "mx-auto inline-flex h-8 w-[84px] items-center overflow-hidden rounded-lg border bg-white transition-[border-color,box-shadow] duration-200 focus-within:ring-2",
                            invalid
                              ? "border-rose-500 focus-within:border-rose-500 focus-within:ring-rose-500/10"
                              : "border-[#E4E4E7] hover:border-[#D4D4D8] focus-within:border-[#18181B] focus-within:ring-[#18181B]/8"
                          )}
                        >
                          <button
                            type="button"
                            tabIndex={-1}
                            disabled={!canDecrease}
                            onClick={() => stepCell(variant, -1)}
                            aria-label={t("adjust.decrease", { sku: variant.sku })}
                            className="grid h-full w-6 shrink-0 cursor-pointer place-items-center text-[#A1A1AA] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            <Minus size={11} aria-hidden />
                          </button>
                          <input
                            value={raw}
                            onChange={(event) =>
                              setValues((prev) => ({ ...prev, [variant.id]: event.target.value.replace(/\D/g, "") }))
                            }
                            inputMode="numeric"
                            aria-label={t("adjust.cellLabel", { sku: variant.sku })}
                            aria-invalid={invalid || undefined}
                            placeholder={mode === "SET" ? String(current) : "0"}
                            className="h-full min-w-0 flex-1 bg-transparent px-0 text-center font-mono text-xs tabular-nums text-[#09090B] outline-none placeholder:text-[#A1A1AA]"
                          />
                          <button
                            type="button"
                            tabIndex={-1}
                            disabled={!canIncrease}
                            onClick={() => stepCell(variant, 1)}
                            aria-label={t("adjust.increase", { sku: variant.sku })}
                            className="grid h-full w-6 shrink-0 cursor-pointer place-items-center text-[#A1A1AA] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            <Plus size={11} aria-hidden />
                          </button>
                        </div>
                        <p
                          className={cn(
                            "mt-1 whitespace-nowrap font-mono text-2xs leading-none tabular-nums",
                            invalid ? "text-rose-600" : next !== null && next !== current ? "text-[#09090B]" : "text-[#A1A1AA]"
                          )}
                        >
                          {current}
                          {next !== null && next !== current && ` → ${next}`}
                        </p>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {hasNegative && <p className="-mt-2 text-xs text-rose-600">{t("adjust.negative")}</p>}
        {!hasNegative && hasTooLarge && <p className="-mt-2 text-xs text-rose-600">{t("adjust.tooLarge")}</p>}

        <AdminTextArea
          label={t("adjust.note")}
          value={note}
          onValueChange={setNote}
          rows={3}
          maxLength={200}
          placeholder={t(`adjust.notePlaceholder.${reason}`)}
        />
        {unit === "METER" && <p className="-mt-2 text-xs text-[#71717A]">{t("adjust.meterUnit")}</p>}
      </div>
    </AdminDialog>
  );
}

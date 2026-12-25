"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ImagePlus, Link2, Lock, Palette, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_CARD_CLASS,
  AdminButton,
  AdminCheckbox,
  AdminConfirmActionDialog,
  AdminDialog,
  AdminField,
  AdminFilterSelect,
  AdminMultiSelect,
  AdminTextField,
  AdminTooltip,
  type AdminContentLang,
} from "@/features/admin/core/ui";
import {
  AttributeEditorDialog,
  type AdminAttributeData,
  type AdminAttributeGroup,
} from "@/features/admin/modules/attributes";
import { type AdminProductAttributeOption, type ProductColorImage } from "../../types/products.types";
import { CUSTOM_SIZE, FREE_SIZE, buildVariantSku, comboKey, type SizeAxis } from "../../utils/saleModes";
import { type VariantRow } from "../../utils/productEditorForm";
import {
  isDraftProductImage,
  prepareAndCropProductImage,
  registerDraftProductImage,
  revokeDraftProductImage,
} from "../../utils/productImage";

/** Tỷ giá tham chiếu chuẩn quy đổi VND ↔ USD cho hiển thị và nhập liệu (1 USD = 25.000 VNĐ) */
const VND_PER_USD = 25_000;

/** Khung hợp nhất trạng thái ăn theo mặc định (disable): nét đứt, nền trầm, icon liên kết mảnh */
const DEFAULT_CELL_SHELL =
  "flex h-8.5 w-full items-center overflow-hidden rounded-lg border border-dashed border-[#D4D4D8] bg-[#FAFAFA] transition-colors hover:border-[#A1A1AA]";

/** Khung hợp nhất trạng thái nhập tay / ghi đè: viền đậm sắc nét, nền trắng, vạch chỉ báo đậm bên trái */
const MANUAL_CELL_SHELL =
  "flex h-8.5 w-full items-center overflow-hidden rounded-lg border border-[#18181B]/75 bg-white shadow-2xs ring-1 ring-[#18181B]/6 transition-[border-color,box-shadow] focus-within:border-[#18181B] focus-within:ring-2 focus-within:ring-[#18181B]/12";

/** Ô nhập chuẩn (tồn kho) */
const STANDARD_CELL_INPUT =
  "h-8.5 w-full rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs text-[#09090B] shadow-2xs outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#A1A1AA] hover:border-[#D4D4D8] focus:border-[#18181B] focus:ring-2 focus:ring-[#18181B]/10";

let rowSeq = 0;
export const newRowKey = () => `new-${Date.now()}-${(rowSeq += 1)}`;

function axisSizes(axis: SizeAxis): string[] {
  if (axis.kind === "custom") return [CUSTOM_SIZE];
  if (axis.kind === "free") return [FREE_SIZE];
  return axis.sizes;
}

/**
 * SKU của sản phẩm:
 * - Hàng trên 50 / 50: Giá bán niêm yết & Màu sắc (tích chọn màu nào tự động fill đủ size theo bảng size vào bảng ngay).
 * - Phần đầu bảng gọn: tiêu đề "Danh sách biến thể SKU" và "Bảng size hiện có" (không tổng, không tồn, không nút đồng bộ).
 * - Mỗi nhóm màu có thanh màu (đổi màu / tạo màu mới / thêm ảnh), ngay dưới là hàng tiêu đề cột riêng rồi tới các dòng size.
 * - Các ô tự ăn theo mặc định (Giá riêng = Giá chung, Mã SKU tự sinh) mặc định `disabled` nét đứt;
 *   bấm nút kích hoạt (bút chì) để chuyển sang nhập tay (viền đậm nổi bật) hoặc bấm hoàn tác về mặc định.
 */
export function ProductSkuField({
  rows,
  onChange,
  productCode,
  axis,
  colors,
  colorGroup,
  onColorCreated,
  basePrice,
  onBasePriceChange,
  stockUnit,
  lang,
  pickedColorIds,
  onPickedColorIdsChange,
  colorImages = [],
  onColorImagesChange,
  primaryColorId,
  onPrimaryColorChange,
  primaryImages = [],
  onPrimaryImagesChange,
}: {
  rows: VariantRow[];
  onChange: (rows: VariantRow[]) => void;
  productCode: string;
  axis: SizeAxis;
  colors: AdminProductAttributeOption[];
  colorGroup?: AdminAttributeGroup | null;
  onColorCreated?: (color: AdminProductAttributeOption) => void;
  basePrice: number;
  onBasePriceChange?: (price: number) => void;
  stockUnit: "piece" | "meter" | null;
  lang?: AdminContentLang;
  pickedColorIds?: string[];
  onPickedColorIdsChange?: (colorIds: string[]) => void;
  colorImages?: ProductColorImage[];
  onColorImagesChange?: (colorImages: ProductColorImage[]) => void;
  primaryColorId?: string | null;
  onPrimaryColorChange?: (colorId: string) => void;
  primaryImages?: string[];
  onPrimaryImagesChange?: (images: string[]) => void;
}) {
  const t = useTranslations("AdminPage.products.sku");
  const tProd = useTranslations("AdminPage.products");
  const tImg = useTranslations("AdminPage.products.image");
  const locale = useLocale();
  const notify = useNotify();

  const activeLang = lang ?? (locale === "en" ? "en" : "vi");
  const [userCurrencyOverride, setUserCurrencyOverride] = useState<"VND" | "USD" | null>(null);
  const [prevLang, setPrevLang] = useState(activeLang);

  if (activeLang !== prevLang) {
    setPrevLang(activeLang);
    setUserCurrencyOverride(null);
  }

  const currencyMode: "VND" | "USD" = userCurrencyOverride ?? (activeLang === "en" ? "USD" : "VND");
  const [userUsdInput, setUserUsdInput] = useState<{ vnd: number; text: string } | null>(null);

  const usdRaw =
    userUsdInput && userUsdInput.vnd === basePrice
      ? userUsdInput.text
      : basePrice > 0
        ? String(Math.round((basePrice / VND_PER_USD) * 100) / 100)
        : "";

  const handleToggleCurrency = (mode: "VND" | "USD") => {
    setUserCurrencyOverride(mode);
    if (mode === "USD") setUserUsdInput(null);
  };

  const equivalentPriceText = useMemo(() => {
    if (!basePrice || basePrice <= 0) return null;
    if (currencyMode === "VND") {
      const usdEstimate = basePrice / VND_PER_USD;
      return `≈ $${usdEstimate.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} USD`;
    }
    return `≈ ${basePrice.toLocaleString("vi-VN")} ₫`;
  }, [basePrice, currencyMode]);

  const formattedDefaultPrice = useMemo(() => {
    if (basePrice <= 0) return t("basePrice");
    return currencyMode === "USD"
      ? `$${(basePrice / VND_PER_USD).toLocaleString("en-US", { maximumFractionDigits: 2 })}`
      : `${basePrice.toLocaleString("vi-VN")} ₫`;
  }, [basePrice, currencyMode, t]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    colorId: string | null;
    imgIndex?: number;
    isPrimary?: boolean;
  } | null>(null);
  // Tạo màu mới bằng dialog chuẩn của module Thuộc tính: `null` = đóng, `"add"` = thêm nhóm mới, `groupKey` = đổi màu nhóm đó
  const [quickColorTarget, setQuickColorTarget] = useState<"add" | string | null>(null);
  // Chỉ auto-focus đúng ô người dùng vừa bấm kích hoạt nhập tay
  const [justActivated, setJustActivated] = useState<{ key: string; field: "sku" | "price" } | null>(null);
  // Xác nhận trước khi xóa biến thể (1 dòng hoặc hàng loạt) hoặc xóa ảnh
  const [pendingDeleteVariants, setPendingDeleteVariants] = useState<{
    keys: Set<string>;
    singleLabel?: string;
  } | null>(null);
  const [confirmDeletePhoto, setConfirmDeletePhoto] = useState(false);

  const colorById = useMemo(() => new Map(colors.map((c) => [c.id, c])), [colors]);
  const allSizes = useMemo(() => axisSizes(axis), [axis]);

  const distinctColorIdsInRows = useMemo(
    () => Array.from(new Set(rows.flatMap((r) => (r.colorId ? [r.colorId] : [])))),
    [rows]
  );

  const effectivePrimaryColorId = useMemo(() => {
    if (primaryColorId && distinctColorIdsInRows.includes(primaryColorId)) return primaryColorId;
    return distinctColorIdsInRows[0] ?? null;
  }, [primaryColorId, distinctColorIdsInRows]);

  const [internalPickedColors, setInternalPickedColors] = useState<string[]>(() => {
    const fromVariants = rows.flatMap((row) => (row.colorId ? [row.colorId] : []));
    return Array.from(new Set(pickedColorIds && pickedColorIds.length > 0 ? pickedColorIds : fromVariants));
  });

  const pickedColors = useMemo(
    () => new Set(pickedColorIds !== undefined ? pickedColorIds : internalPickedColors),
    [pickedColorIds, internalPickedColors]
  );

  const updatePickedColors = (nextIds: string[]) => {
    setInternalPickedColors(nextIds);
    onPickedColorIdsChange?.(nextIds);
  };

  const colorChoices = useMemo(
    () => colors.filter((c) => c.isActive || pickedColors.has(c.id)),
    [colors, pickedColors]
  );

  const usedColorIds = useMemo(() => new Set([...distinctColorIdsInRows, ...pickedColors]), [distinctColorIdsInRows, pickedColors]);
  const unusedColors = useMemo(() => colorChoices.filter((c) => !usedColorIds.has(c.id)), [colorChoices, usedColorIds]);

  const sortRows = (nextRows: VariantRow[], colorOrderList: (string | null)[]) => {
    const colorOrder = new Map<string | null, number>(colorOrderList.map((c, idx) => [c, idx]));
    const sizeOrder = new Map<string, number>(allSizes.map((s, idx) => [s, idx]));
    return [...nextRows].sort((a, b) => {
      const cA = colorOrder.get(a.colorId) ?? Number.MAX_SAFE_INTEGER;
      const cB = colorOrder.get(b.colorId) ?? Number.MAX_SAFE_INTEGER;
      if (cA !== cB) return cA - cB;
      const sA = sizeOrder.get(a.size) ?? Number.MAX_SAFE_INTEGER;
      const sB = sizeOrder.get(b.size) ?? Number.MAX_SAFE_INTEGER;
      return sA - sB;
    });
  };

  /**
   * Tích chọn hoặc bỏ chọn màu trong dropdown:
   * - Thêm màu → tự động fill đủ toàn bộ size của bảng size hiện có vào bảng ngay lập tức.
   * - Bỏ màu → gỡ các dòng chưa phát sinh đơn (`!inUse`); giữ nguyên dòng đã có đơn và báo nhẹ.
   */
  const applySelectedColors = (nextColorIds: string[], extraColor?: AdminProductAttributeOption) => {
    const nextSet = new Set(nextColorIds);
    const lookup = new Map(colorById);
    if (extraColor) lookup.set(extraColor.id, extraColor);

    const lockedKeptColorIds = new Set<string>();
    const keptRows = rows.filter((row) => {
      // Nếu đã chọn màu thì dọn dòng không màu chưa phát sinh đơn
      if (row.colorId === null) return nextColorIds.length === 0 || row.inUse;
      if (nextSet.has(row.colorId)) return true;
      if (row.inUse) {
        lockedKeptColorIds.add(row.colorId);
        return true;
      }
      return false;
    });

    if (lockedKeptColorIds.size > 0) {
      lockedKeptColorIds.forEach((id) => nextSet.add(id));
      notify.error("PRODUCT_VARIANT_IN_USE");
    }

    const existingCombos = new Set(keptRows.map((r) => comboKey(r.colorId, r.size)));
    const addedRows: VariantRow[] = [];
    for (const colorId of nextColorIds) {
      const colorName = lookup.get(colorId)?.name ?? "";
      for (const size of allSizes) {
        if (!existingCombos.has(comboKey(colorId, size))) {
          addedRows.push({
            key: newRowKey(),
            colorId,
            color: colorName,
            size,
            skuAuto: true,
            sku: "",
            price: null,
            stock: 0,
            inUse: false,
          });
        }
      }
    }

    const finalColorList = [...nextSet];
    updatePickedColors(finalColorList);
    onChange(sortRows([...keptRows, ...addedRows], finalColorList));
  };

  /** Đổi màu của một nhóm màu chưa phát sinh đơn sang một màu khác chưa dùng */
  const handleChangeGroupColor = (
    oldColorId: string | null,
    newColorId: string,
    extraColor?: AdminProductAttributeOption
  ) => {
    if (oldColorId === newColorId) return;
    const targetColor = extraColor ?? colorById.get(newColorId);
    if (!targetColor) return;

    const updatedRows = rows.map((row) =>
      row.colorId === oldColorId ? { ...row, colorId: targetColor.id, color: targetColor.name } : row
    );

    const nextPicked = new Set(pickedColors);
    if (oldColorId) nextPicked.delete(oldColorId);
    nextPicked.add(targetColor.id);
    const nextPickedList = [...nextPicked];

    updatePickedColors(nextPickedList);

    // Chuyển luôn ảnh màu phụ và màu chính (nếu đang là màu chính) sang màu mới
    if (oldColorId && onColorImagesChange) {
      onColorImagesChange(
        colorImages.map((ci) => (ci.colorId === oldColorId ? { ...ci, colorId: targetColor.id } : ci))
      );
    }
    if (oldColorId && oldColorId === effectivePrimaryColorId) {
      onPrimaryColorChange?.(targetColor.id);
    }

    onChange(sortRows(updatedRows, nextPickedList));
  };

  /** Bấm "+ Thêm biến thể": còn màu chưa dùng → thêm luôn 1 nhóm màu mới đủ size; hết màu → mở dialog tạo thuộc tính màu */
  const handleAddVariantGroup = () => {
    const nextColor = unusedColors[0];
    if (nextColor) {
      applySelectedColors([...pickedColors, nextColor.id]);
      return;
    }
    if (colorGroup) setQuickColorTarget("add");
  };

  /** Sau khi tạo màu mới từ dialog Thuộc tính: tìm giá trị mới tạo, thêm vào danh sách và áp dụng ngay cho bảng */
  const handleAttributeColorSaved = (data: AdminAttributeData) => {
    if (!colorGroup) return;
    const existingIds = new Set(colors.map((c) => c.id));
    const colorValues = data.values.filter((v) => v.groupId === colorGroup.id);
    const created =
      colorValues.find((v) => !existingIds.has(v.id)) ??
      [...colorValues].sort((a, b) => b.position - a.position)[0];
    if (!created) {
      setQuickColorTarget(null);
      return;
    }

    const nextOption: AdminProductAttributeOption = {
      id: created.id,
      group: "COLOR",
      code: created.code,
      name: created.name,
      hex: created.hex,
      isActive: created.isActive,
    };

    onColorCreated?.(nextOption);
    if (quickColorTarget === "add") {
      applySelectedColors([...pickedColors, nextOption.id], nextOption);
    } else if (quickColorTarget) {
      handleChangeGroupColor(
        quickColorTarget === "__no_color__" ? null : quickColorTarget,
        nextOption.id,
        nextOption
      );
    }
    setQuickColorTarget(null);
  };

  const handleUpdateColorSlot = (colorId: string, slotIndex: number, newUrl: string) => {
    if (!onColorImagesChange) return;
    const prevEntry = colorImages.find((ci) => ci.colorId === colorId);
    const prevImgs = prevEntry ? [...prevEntry.images] : [];
    const oldUrl = prevImgs[slotIndex];

    if (!newUrl) {
      if (oldUrl && isDraftProductImage(oldUrl)) revokeDraftProductImage(oldUrl);
      const nextImgs = prevImgs.filter((_, idx) => idx !== slotIndex);
      onColorImagesChange(
        colorImages
          .map((ci) => (ci.colorId === colorId ? { ...ci, images: nextImgs } : ci))
          .filter((ci) => ci.images.length > 0)
      );
      return;
    }

    if (oldUrl && oldUrl !== newUrl && isDraftProductImage(oldUrl)) revokeDraftProductImage(oldUrl);
    const nextImgs = [...prevImgs];
    if (slotIndex < nextImgs.length) nextImgs[slotIndex] = newUrl;
    else nextImgs.push(newUrl);
    const cappedImgs = nextImgs.slice(0, 2);

    const exists = colorImages.some((ci) => ci.colorId === colorId);
    onColorImagesChange(
      exists
        ? colorImages.map((ci) => (ci.colorId === colorId ? { ...ci, images: cappedImgs } : ci))
        : [...colorImages, { colorId, images: cappedImgs }]
    );
  };

  const update = (key: string, patch: Partial<VariantRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const removeRows = (keysToRemove: Set<string>) => {
    const remaining = rows.filter((r) => !keysToRemove.has(r.key) || r.inUse);
    const remainingColorIds = Array.from(new Set(remaining.flatMap((r) => (r.colorId ? [r.colorId] : []))));
    updatePickedColors(remainingColorIds);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      keysToRemove.forEach((k) => next.delete(k));
      return next;
    });
    onChange(remaining);
  };

  const previewSku = (row: VariantRow) =>
    buildVariantSku({
      productCode,
      colorCode: row.colorId ? (colorById.get(row.colorId)?.code ?? null) : row.color || null,
      size: row.size,
    });

  const sizeLabel = (size: string) =>
    size === CUSTOM_SIZE ? t("customSize") : size === FREE_SIZE ? t("freeSize") : size;
  const sizeInvalid = (size: string) => !allSizes.includes(size);

  const colorGroups = useMemo(() => {
    const groupsMap = new Map<
      string,
      {
        groupKey: string;
        colorId: string | null;
        colorName: string;
        colorHex: string | null;
        rows: VariantRow[];
      }
    >();

    for (const row of rows) {
      const groupKey = row.colorId ?? "__no_color__";
      const existingGroup = groupsMap.get(groupKey);
      if (existingGroup) {
        existingGroup.rows.push(row);
      } else {
        const colorObj = row.colorId ? colorById.get(row.colorId) : null;
        groupsMap.set(groupKey, {
          groupKey,
          colorId: row.colorId,
          colorName: colorObj?.name ?? (row.color || t("noColor")),
          colorHex: colorObj?.hex ?? null,
          rows: [row],
        });
      }
    }

    return Array.from(groupsMap.values()).map((g) => ({
      ...g,
      isPrimary: Boolean(g.colorId && g.colorId === effectivePrimaryColorId),
      hasInUse: g.rows.some((r) => r.inUse),
    }));
  }, [rows, colorById, effectivePrimaryColorId, t]);

  return (
    <div className="space-y-5">
      {/* Hàng trên 50 / 50: Giá bán niêm yết & Màu sắc (chọn màu tự fill ngay vào bảng) */}
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-6">
        <AdminTextField
          label={
            <span className="flex w-full items-center justify-between gap-1.5">
              <span>{tProd("field.basePrice")}</span>
              {equivalentPriceText && (
                <span className="text-2xs font-normal tabular-nums text-[#71717A]">{equivalentPriceText}</span>
              )}
            </span>
          }
          required
          mask="currency"
          currencyOptions={
            currencyMode === "USD"
              ? { thousandSeparator: ",", decimalScale: 2 }
              : { thousandSeparator: ".", decimalScale: 0 }
          }
          value={currencyMode === "USD" ? usdRaw : basePrice > 0 ? String(basePrice) : ""}
          onValueChange={(_display, raw) => {
            if (currencyMode === "USD") {
              const usdNum = parseFloat(raw);
              const vnd = Number.isFinite(usdNum) ? Math.max(0, Math.round(usdNum * VND_PER_USD)) : 0;
              setUserUsdInput({ vnd, text: raw });
              onBasePriceChange?.(vnd);
            } else {
              setUserUsdInput(null);
              const vnd = Math.max(0, Math.round(Number(raw) || 0));
              onBasePriceChange?.(vnd);
            }
          }}
          placeholder={currencyMode === "USD" ? "0.00" : "0"}
          prefix={<span className="text-xs font-medium text-[#71717A]">{currencyMode === "USD" ? "$" : "₫"}</span>}
          suffix={
            <div className="flex items-center gap-0.5 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 text-2xs">
              <button
                type="button"
                onClick={() => handleToggleCurrency("VND")}
                className={cn(
                  "cursor-pointer rounded-md px-1.5 py-0.5 font-medium transition-all",
                  currencyMode === "VND"
                    ? "bg-white font-semibold text-[#09090B] shadow-2xs"
                    : "text-[#71717A] hover:text-[#09090B]"
                )}
              >
                VNĐ
              </button>
              <button
                type="button"
                onClick={() => handleToggleCurrency("USD")}
                className={cn(
                  "cursor-pointer rounded-md px-1.5 py-0.5 font-medium transition-all",
                  currencyMode === "USD"
                    ? "bg-white font-semibold text-[#09090B] shadow-2xs"
                    : "text-[#71717A] hover:text-[#09090B]"
                )}
              >
                USD
              </button>
            </div>
          }
          inputClassName="text-left text-sm font-normal tabular-nums text-[#09090B]"
        />

        <AdminField label={t("colors")}>
          <AdminMultiSelect
            value={[...pickedColors]}
            options={colorChoices.map((c) => ({
              value: c.id,
              label: c.name,
              colorHex: c.hex,
            }))}
            onChange={(nextIds) => applySelectedColors(nextIds)}
            placeholder={t("selectColorsPlaceholder")}
            selectAllText={t("selectAll")}
            deselectAllText={t("deselectAll")}
            summaryFormatter={(count) => t("colorsPicked", { count })}
          />
        </AdminField>
      </div>

      {/* Khung bảng danh sách biến thể SKU */}
      <section className={cn(ADMIN_CARD_CLASS, "@container overflow-hidden")}>
        {/* Đầu bảng: CHỈ Tiêu đề (trái) & Bảng size hiện có (phải) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-white px-4 py-3">
          <span className="text-sm font-semibold text-[#09090B]">{t("tableTitle")}</span>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#71717A]">
            <span>{t("availableSizesLabel")}:</span>
            {allSizes.map((s) => (
              <span
                key={s}
                className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-2xs font-medium text-[#18181B]"
              >
                {sizeLabel(s)}
              </span>
            ))}
          </div>
        </div>

        {/* Thanh thao tác hàng loạt khi có dòng được chọn */}
        {selectedIds.size > 0 && (
          <div className="flex h-11 items-center gap-3 border-b border-dashed border-[#E4E4E7] bg-white px-4">
            <span className="flex">
              <AdminCheckbox
                checked={selectedIds.size === rows.filter((r) => !r.inUse).length && rows.some((r) => !r.inUse)}
                indeterminate={
                  selectedIds.size > 0 && selectedIds.size < rows.filter((r) => !r.inUse).length
                }
                onChange={(checked) => {
                  if (checked) {
                    setSelectedIds(new Set(rows.filter((r) => !r.inUse).map((r) => r.key)));
                  } else {
                    setSelectedIds(new Set());
                  }
                }}
                label={t("selectAll")}
              />
            </span>
            <span className="mr-auto truncate text-xs font-medium text-[#09090B]">
              {t("selectedCount", { count: selectedIds.size })}
            </span>
            <AdminButton
              variant="danger"
              size="sm"
              onClick={() => setPendingDeleteVariants({ keys: new Set(selectedIds) })}
              icon={<Trash2 size={13} className="shrink-0" />}
              className="shrink-0 whitespace-nowrap"
            >
              {t("deleteSelected")}
            </AdminButton>
          </div>
        )}

        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#71717A]">
            <p className="font-medium text-[#09090B]">{t("emptyAutoFill")}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {(unusedColors.length > 0 || colorGroup) && (
                <AdminButton
                  variant="secondary"
                  size="sm"
                  onClick={handleAddVariantGroup}
                  icon={<Plus size={14} className="shrink-0" />}
                >
                  {unusedColors.length > 0 ? t("addVariant") : t("createColorAndAdd")}
                </AdminButton>
              )}
              {unusedColors.length > 0 && colorGroup && (
                <AdminButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setQuickColorTarget("add")}
                  icon={<Palette size={13} className="shrink-0" />}
                >
                  {t("createColorOption")}
                </AdminButton>
              )}
            </div>
          </div>
        ) : (
          <div className="max-h-[480px] divide-y divide-[#E4E4E7] overflow-y-auto">
            {colorGroups.map((group) => {
              const isPrimary = group.isPrimary;
              const entry = colorImages.find((ci) => ci.colorId === group.colorId);
              const secondaryImgs = entry?.images ?? [];
              const primaryCover = primaryImages?.[0];
              const deletableRows = group.rows.filter((r) => !r.inUse);
              const selectedInGroup = deletableRows.filter((r) => selectedIds.has(r.key)).length;
              const allGroupSelected = deletableRows.length > 0 && selectedInGroup === deletableRows.length;
              const someGroupSelected = selectedInGroup > 0 && selectedInGroup < deletableRows.length;

              // Danh sách màu cho phép đổi ở nhóm này (màu hiện tại + các màu chưa dùng)
              const switchableColors = colorChoices.filter(
                (c) => c.id === group.colorId || !usedColorIds.has(c.id)
              );

              return (
                <div key={group.groupKey} className="overflow-x-auto">
                  {/* 1. Thanh tiêu đề màu (đổi màu / tạo màu mới / đặt màu chính / ảnh màu) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAFAFA] px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {!group.hasInUse ? (
                        <div className="w-44">
                          <AdminFilterSelect
                            value={group.colorId ?? ""}
                            placeholder={t("noColor")}
                            options={switchableColors.map((c) => ({
                              value: c.id,
                              text: c.name,
                              label: (
                                <span className="inline-flex items-center gap-2">
                                  {c.hex && (
                                    <span
                                      aria-hidden
                                      className="size-3 shrink-0 rounded-full border border-black/15"
                                      style={{ backgroundColor: c.hex }}
                                    />
                                  )}
                                  <span className="truncate font-medium">{c.name}</span>
                                </span>
                              ),
                            }))}
                            onChange={(nextColorId) => handleChangeGroupColor(group.colorId, nextColorId)}
                            footerAction={
                              colorGroup
                                ? {
                                    label: t("createColorOption"),
                                    icon: Plus,
                                    onSelect: () => setQuickColorTarget(group.groupKey),
                                  }
                                : undefined
                            }
                            className="h-8 w-full text-xs"
                          />
                        </div>
                      ) : (
                        <AdminTooltip content={t("colorLockedInUse")}>
                          <span className="inline-flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-semibold text-[#09090B]">
                            {group.colorHex && (
                              <span
                                aria-hidden
                                className="size-3 shrink-0 rounded-full border border-black/15"
                                style={{ backgroundColor: group.colorHex }}
                              />
                            )}
                            <span>{group.colorName}</span>
                            <Lock size={11} className="text-[#A1A1AA]" aria-hidden />
                          </span>
                        </AdminTooltip>
                      )}

                      {group.colorId &&
                        (isPrimary ? (
                          <span className="rounded bg-[#18181B] px-1.5 py-0.5 text-2xs font-medium text-white shadow-2xs">
                            {tImg("primaryColorBadge")}
                          </span>
                        ) : (
                          <span className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-2xs font-medium text-[#71717A] shadow-2xs">
                            {tImg("secondaryColorBadge")}
                          </span>
                        ))}

                      {group.colorId && !isPrimary && onPrimaryColorChange && (
                        <button
                          type="button"
                          onClick={() => onPrimaryColorChange(group.colorId!)}
                          className="cursor-pointer text-2xs text-[#71717A] transition-colors hover:text-[#18181B] hover:underline"
                        >
                          {tImg("setAsPrimary")}
                        </button>
                      )}
                    </div>

                    {/* Ảnh đại diện / ảnh màu */}
                    {group.colorId && (
                      <div className="flex items-center gap-2">
                        {isPrimary ? (
                          <>
                            {primaryCover && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewImage({
                                    url: primaryCover,
                                    colorId: group.colorId,
                                    imgIndex: 0,
                                    isPrimary: true,
                                  })
                                }
                                className="relative h-8 w-6 shrink-0 cursor-pointer overflow-hidden rounded border border-[#E4E4E7] bg-white shadow-2xs transition-all hover:scale-105 hover:border-[#18181B]"
                                title={t("previewPhotoTitle")}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={primaryCover} alt="" className="size-full object-cover" />
                              </button>
                            )}
                            <label
                              title={primaryCover ? t("addMainAlbumPhotoTitle") : t("addMainCoverPhotoTitle")}
                              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-[#D4D4D8] bg-white px-2 text-2xs font-medium text-[#71717A] shadow-2xs transition-all hover:border-[#18181B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                            >
                              <ImagePlus size={13} className="shrink-0 text-[#71717A]" />
                              <span>{primaryCover ? t("addAlbumPhoto") : t("addPhoto")}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = "";
                                  if (!file) return;
                                  const prepared = await prepareAndCropProductImage(file);
                                  if (!prepared.success) {
                                    notify.error(prepared.error, "IMAGE_UPLOAD_FAILED");
                                    return;
                                  }
                                  const draftUrl = registerDraftProductImage(prepared.file);
                                  onPrimaryImagesChange?.([...(primaryImages ?? []), draftUrl]);
                                }}
                              />
                            </label>
                          </>
                        ) : (
                          <>
                            {secondaryImgs.map((url, imgIndex) => (
                              <button
                                key={url}
                                type="button"
                                onClick={() =>
                                  setPreviewImage({
                                    url,
                                    colorId: group.colorId,
                                    imgIndex,
                                    isPrimary: false,
                                  })
                                }
                                className="relative h-8 w-6 shrink-0 cursor-pointer overflow-hidden rounded border border-[#E4E4E7] bg-white shadow-2xs transition-all hover:scale-105 hover:border-[#18181B]"
                                title={t("previewPhotoTitle")}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={url} alt="" className="size-full object-cover" />
                              </button>
                            ))}

                            {secondaryImgs.length < 2 && (
                              <label
                                title={tImg("add")}
                                className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-[#D4D4D8] bg-white px-2 text-2xs font-medium text-[#71717A] shadow-2xs transition-all hover:border-[#18181B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                              >
                                <ImagePlus size={13} className="shrink-0 text-[#71717A]" />
                                <span>
                                  {secondaryImgs.length === 0
                                    ? t("addPhoto")
                                    : t("addPhotoWithCount", { count: secondaryImgs.length })}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = "";
                                    if (!file) return;
                                    const prepared = await prepareAndCropProductImage(file);
                                    if (!prepared.success) {
                                      notify.error(prepared.error, "IMAGE_UPLOAD_FAILED");
                                      return;
                                    }
                                    const draftUrl = registerDraftProductImage(prepared.file);
                                    handleUpdateColorSlot(group.colorId!, secondaryImgs.length, draftUrl);
                                  }}
                                />
                              </label>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 2. Bảng của riêng màu này — hàng tiêu đề cột nằm ngay dưới thanh màu */}
                  <table className="w-full border-separate border-spacing-0 text-body" style={{ minWidth: 720 }}>
                    <thead>
                      <tr className="h-9 bg-white text-xs font-medium text-[#71717A]">
                        <th className="w-11 border-y border-dashed border-[#E4E4E7] pl-4 pr-1 text-left">
                          <span className="flex">
                            <AdminCheckbox
                              checked={allGroupSelected}
                              indeterminate={someGroupSelected}
                              disabled={deletableRows.length === 0}
                              onChange={(checked) => {
                                setSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  deletableRows.forEach((r) => {
                                    if (checked) next.add(r.key);
                                    else next.delete(r.key);
                                  });
                                  return next;
                                });
                              }}
                              label={t("selectAll")}
                            />
                          </span>
                        </th>
                        <th className="w-20 border-y border-dashed border-[#E4E4E7] px-3 py-2 text-left text-xs font-medium text-[#71717A]">
                          {t("size")}
                        </th>
                        <th className="min-w-[220px] border-y border-dashed border-[#E4E4E7] px-3 py-2 text-left text-xs font-medium text-[#71717A]">
                          {t("code")}
                        </th>
                        <th className="w-52 border-y border-dashed border-[#E4E4E7] px-3 py-2 text-right text-xs font-medium text-[#71717A]">
                          {t("price")}
                        </th>
                        {stockUnit && (
                          <th className="w-28 border-y border-dashed border-[#E4E4E7] px-3 py-2 text-right text-xs font-medium text-[#71717A]">
                            {stockUnit === "meter" ? t("stockMeters") : t("stock")}
                          </th>
                        )}
                        <th className="w-11 border-y border-dashed border-[#E4E4E7] pl-1 pr-4 text-right">
                          <span className="sr-only">{t("remove")}</span>
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {group.rows.map((row) => {
                        const isSelected = selectedIds.has(row.key);
                        const isDuplicate =
                          rows.filter((r) => comboKey(r.colorId, r.size) === comboKey(row.colorId, row.size)).length >
                          1;
                        const isInv = sizeInvalid(row.size);
                        const isManualPrice = row.price !== null;
                        const isManualSku = !row.id && !row.skuAuto;

                        return (
                          <tr
                            key={row.key}
                            data-selected={isSelected || undefined}
                            className="transition-colors hover:bg-[#FAFAFA] data-selected:bg-[#F4F4F5]/70 [&:not(:last-child)>td]:border-b [&:not(:last-child)>td]:border-dashed [&:not(:last-child)>td]:border-[#E4E4E7]"
                          >
                            {/* Checkbox */}
                            <td className="py-2.5 pl-4 pr-1">
                              <span className="flex">
                                <AdminCheckbox
                                  checked={isSelected}
                                  onChange={(checked) => {
                                    setSelectedIds((prev) => {
                                      const next = new Set(prev);
                                      if (checked) next.add(row.key);
                                      else next.delete(row.key);
                                      return next;
                                    });
                                  }}
                                  label={t("selectVariant", { size: row.size })}
                                  disabled={row.inUse}
                                />
                              </span>
                            </td>

                            {/* Kích cỡ */}
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-1.5">
                                <AdminTooltip
                                  content={isInv ? t("sizeInvalid") : isDuplicate ? t("duplicateVariantError") : null}
                                >
                                  <span
                                    className={cn(
                                      "font-mono text-sm font-semibold",
                                      isInv || isDuplicate
                                        ? "rounded bg-rose-50 px-1.5 py-0.5 text-rose-700"
                                        : "text-[#09090B]"
                                    )}
                                  >
                                    {sizeLabel(row.size)}
                                  </span>
                                </AdminTooltip>
                                {isDuplicate && (
                                  <AdminTooltip content={t("duplicateVariantError")}>
                                    <AlertTriangle size={13} className="shrink-0 text-amber-600" />
                                  </AdminTooltip>
                                )}
                              </div>
                            </td>

                            {/* Mã SKU — đã lưu thì chỉ view thuần; mới tạo dùng khung hợp nhất nét đứt (tự sinh) ↔ viền đậm + vạch đen (nhập tay) */}
                            <td className="px-3 py-2.5">
                              {row.id ? (
                                <span className="block truncate font-mono text-xs font-medium text-[#3F3F46]">
                                  {row.sku}
                                </span>
                              ) : (
                                <div className={isManualSku ? MANUAL_CELL_SHELL : DEFAULT_CELL_SHELL}>
                                  <AdminTooltip
                                    content={isManualSku ? t("skuCustomOverride") : t("skuFollowingAuto")}
                                  >
                                    <span className="flex h-full shrink-0 items-center pl-2.5 pr-1.5">
                                      {isManualSku ? (
                                        <span className="h-3.5 w-1 rounded-full bg-[#18181B]" aria-hidden />
                                      ) : (
                                        <Link2 size={12} className="text-[#A1A1AA]" aria-hidden />
                                      )}
                                    </span>
                                  </AdminTooltip>
                                  <input
                                    disabled={row.skuAuto}
                                    autoFocus={justActivated?.key === row.key && justActivated.field === "sku"}
                                    value={row.skuAuto ? previewSku(row) : row.sku}
                                    onChange={(e) => update(row.key, { sku: e.target.value.toUpperCase() })}
                                    placeholder={t("codePlaceholder")}
                                    aria-label={t("code")}
                                    className={cn(
                                      "min-w-0 flex-1 bg-transparent pr-2 font-mono text-xs outline-none",
                                      isManualSku
                                        ? "font-semibold text-[#09090B]"
                                        : "cursor-not-allowed text-[#71717A]"
                                    )}
                                  />
                                  <AdminTooltip content={row.skuAuto ? t("enableManualSku") : t("revertAutoSku")}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const enabling = row.skuAuto;
                                        setJustActivated(enabling ? { key: row.key, field: "sku" } : null);
                                        update(row.key, {
                                          skuAuto: !row.skuAuto,
                                          sku: enabling ? row.sku || previewSku(row) : "",
                                        });
                                      }}
                                      aria-label={row.skuAuto ? t("enableManualSku") : t("revertAutoSku")}
                                      className={cn(
                                        "grid h-full w-8 shrink-0 cursor-pointer place-items-center text-[#71717A] transition-colors hover:text-[#09090B]",
                                        isManualSku
                                          ? "border-l border-[#E4E4E7] hover:bg-[#F4F4F5]"
                                          : "border-l border-dashed border-[#E4E4E7] hover:bg-white"
                                      )}
                                    >
                                      {row.skuAuto ? <Pencil size={12} /> : <RotateCcw size={12} />}
                                    </button>
                                  </AdminTooltip>
                                </div>
                              )}
                            </td>

                            {/* Giá riêng — khung hợp nhất: mặc định (viền nét đứt + icon liên kết + nút bút chì) ↔ nhập tay (viền đậm + vạch đen + nút hoàn tác) */}
                            <td className="px-3 py-2.5 text-right">
                              <div className={isManualPrice ? MANUAL_CELL_SHELL : DEFAULT_CELL_SHELL}>
                                <AdminTooltip
                                  content={isManualPrice ? t("priceCustomOverride") : t("priceFollowingBase")}
                                >
                                  <span className="flex h-full shrink-0 items-center pl-2.5 pr-1">
                                    {isManualPrice ? (
                                      <span className="h-3.5 w-1 rounded-full bg-[#18181B]" aria-hidden />
                                    ) : (
                                      <Link2 size={12} className="text-[#A1A1AA]" aria-hidden />
                                    )}
                                  </span>
                                </AdminTooltip>

                                {isManualPrice ? (
                                  <div className="flex min-w-0 flex-1 items-center gap-1 pr-2">
                                    <input
                                      type="number"
                                      min={0}
                                      step={10000}
                                      autoFocus={justActivated?.key === row.key && justActivated.field === "price"}
                                      value={row.price ? String(row.price) : ""}
                                      placeholder="0"
                                      onChange={(e) =>
                                        update(row.key, {
                                          price:
                                            e.target.value === ""
                                              ? 0
                                              : Math.max(0, Math.round(Number(e.target.value) || 0)),
                                        })
                                      }
                                      aria-label={t("price")}
                                      className="min-w-0 flex-1 bg-transparent text-right font-mono text-xs font-semibold tabular-nums text-[#09090B] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                    />
                                    <span className="shrink-0 text-xs text-[#A1A1AA]">₫</span>
                                  </div>
                                ) : (
                                  <span className="min-w-0 flex-1 cursor-not-allowed truncate pr-2 text-right font-mono text-xs tabular-nums text-[#71717A] select-none">
                                    {formattedDefaultPrice}
                                  </span>
                                )}

                                <AdminTooltip content={isManualPrice ? t("revertBasePrice") : t("enableManualPrice")}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const enabling = !isManualPrice;
                                      setJustActivated(enabling ? { key: row.key, field: "price" } : null);
                                      update(row.key, {
                                        price: isManualPrice ? null : basePrice > 0 ? basePrice : 100000,
                                      });
                                    }}
                                    aria-label={isManualPrice ? t("revertBasePrice") : t("enableManualPrice")}
                                    className={cn(
                                      "grid h-full w-8 shrink-0 cursor-pointer place-items-center text-[#71717A] transition-colors hover:text-[#09090B]",
                                      isManualPrice
                                        ? "border-l border-[#E4E4E7] hover:bg-[#F4F4F5]"
                                        : "border-l border-dashed border-[#E4E4E7] hover:bg-white"
                                    )}
                                  >
                                    {isManualPrice ? <RotateCcw size={12} /> : <Pencil size={12} />}
                                  </button>
                                </AdminTooltip>
                              </div>
                            </td>

                            {/* Tồn kho */}
                            {stockUnit && (
                              <td className="px-3 py-2.5 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  value={row.stock}
                                  onChange={(e) =>
                                    update(row.key, { stock: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                                  }
                                  aria-label={t("stock")}
                                  className={cn(STANDARD_CELL_INPUT, "text-right font-mono tabular-nums")}
                                />
                              </td>
                            )}

                            {/* Xóa biến thể */}
                            <td className="py-2.5 pl-1 pr-4 text-right">
                              <AdminTooltip content={row.inUse ? t("inUse") : t("remove")}>
                                <span className="inline-grid" tabIndex={row.inUse ? 0 : undefined}>
                                  <button
                                    type="button"
                                    disabled={row.inUse}
                                    onClick={() =>
                                      setPendingDeleteVariants({
                                        keys: new Set([row.key]),
                                        singleLabel: `${group.colorName} / ${sizeLabel(row.size)}`,
                                      })
                                    }
                                    aria-label={t("remove")}
                                    className="grid size-7 cursor-pointer place-items-center rounded-md text-[#A1A1AA] transition-colors hover:bg-[#F4F4F5] hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </span>
                              </AdminTooltip>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}

        {/* Chân bảng: Thêm biến thể (tự dùng màu còn lại; nếu hết màu mở dialog thuộc tính màu) + nút tạo màu mới */}
        {rows.length > 0 && (unusedColors.length > 0 || colorGroup) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[#E4E4E7] bg-white p-2.5">
            <button
              type="button"
              onClick={handleAddVariantGroup}
              className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#D4D4D8] bg-white px-3 py-2 text-xs font-medium text-[#52525B] transition-all hover:border-[#18181B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
            >
              <Plus size={14} className="shrink-0" />
              <span>{unusedColors.length > 0 ? t("addVariant") : t("createColorAndAdd")}</span>
            </button>

            {unusedColors.length > 0 && colorGroup && (
              <button
                type="button"
                onClick={() => setQuickColorTarget("add")}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#3F3F46] transition-colors hover:border-[#18181B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
              >
                <Palette size={13} aria-hidden />
                <span>{t("createColorOption")}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Dialog tạo thuộc tính màu mới — tái sử dụng trực tiếp dialog chuẩn từ module Thuộc tính */}
      {quickColorTarget !== null && colorGroup && (
        <AttributeEditorDialog
          target={{ type: "value", group: colorGroup, value: null }}
          onOpenChange={(open) => !open && setQuickColorTarget(null)}
          onSaved={handleAttributeColorSaved}
        />
      )}

      {/* Dialog xem ảnh phóng to */}
      {previewImage && (
        <AdminDialog
          open={Boolean(previewImage)}
          onOpenChange={(open) => {
            if (!open) setPreviewImage(null);
          }}
          title={<span className="sr-only">{t("previewColorImage")}</span>}
          bare
          disableDivider
          size="sm"
          className="max-w-[340px] overflow-hidden rounded-2xl sm:max-w-[400px] [&>header]:hidden"
        >
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#F4F4F5]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewImage.url} alt="" className="size-full select-none object-cover" />
            {isDraftProductImage(previewImage.url) && (
              <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-md bg-amber-500/95 px-2 py-0.5 text-xs font-semibold text-white shadow-md backdrop-blur-xs">
                {t("draft")}
              </span>
            )}
            <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
              <button
                type="button"
                title={t("removePhoto")}
                aria-label={t("removePhoto")}
                onClick={() => setConfirmDeletePhoto(true)}
                className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/60 text-white shadow-md backdrop-blur-xs transition-colors hover:bg-rose-600 focus-visible:outline-none"
              >
                <Trash2 size={15} />
              </button>
              <button
                type="button"
                title={t("close")}
                aria-label={t("close")}
                onClick={() => setPreviewImage(null)}
                className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/60 text-white shadow-md backdrop-blur-xs transition-colors hover:bg-black/80 focus-visible:outline-none"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </AdminDialog>
      )}

      {/* Xác nhận xóa biến thể (1 dòng hoặc hàng loạt) */}
      {pendingDeleteVariants && (
        <AdminConfirmActionDialog
          open
          onOpenChange={(open) => {
            if (!open) setPendingDeleteVariants(null);
          }}
          tone="danger"
          title={
            pendingDeleteVariants.singleLabel
              ? tProd("confirm.deleteVariantTitle", { name: pendingDeleteVariants.singleLabel })
              : tProd("confirm.deleteVariantsTitle", { count: pendingDeleteVariants.keys.size })
          }
          description={
            pendingDeleteVariants.singleLabel
              ? tProd("confirm.deleteVariantDesc")
              : tProd("confirm.deleteVariantsDesc")
          }
          cancelLabel={tProd("confirm.cancel")}
          confirmLabel={tProd("confirm.deleteConfirm")}
          onConfirm={() => {
            removeRows(pendingDeleteVariants.keys);
            setPendingDeleteVariants(null);
          }}
        />
      )}

      {/* Xác nhận xóa ảnh màu */}
      {confirmDeletePhoto && previewImage && (
        <AdminConfirmActionDialog
          open
          onOpenChange={setConfirmDeletePhoto}
          tone="danger"
          title={tProd("confirm.deletePhotoTitle")}
          description={tProd("confirm.deletePhotoDesc")}
          cancelLabel={tProd("confirm.cancel")}
          confirmLabel={tProd("confirm.deleteConfirm")}
          onConfirm={() => {
            if (previewImage.isPrimary) {
              onPrimaryImagesChange?.((primaryImages ?? []).filter((_, idx) => idx !== 0));
            } else if (previewImage.colorId && typeof previewImage.imgIndex === "number") {
              handleUpdateColorSlot(previewImage.colorId, previewImage.imgIndex, "");
            }
            setConfirmDeletePhoto(false);
            setPreviewImage(null);
          }}
        />
      )}
    </div>
  );
}

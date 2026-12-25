"use client";

import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { AdminConfirmActionDialog, AdminFilterSelect, AdminTooltip } from "@/features/admin/core/ui";
import {
  CARE_ICONS,
  CompositionBar,
  MaterialSwatch,
  isCareCode,
  isFiber,
} from "@/features/admin/modules/materials";
import { type AdminProductMaterialOption, type ProductSetItem } from "../../types/products.types";

const INHERIT = "__main__";
const COLOR_DEFAULT = "__default__";

/**
 * Các món trong bộ (áo, quần, khăn, mấn...):
 * Giữ thiết kế nối dây (timeline nodes) trực quan bên trái, mỗi món chọn được cả Chất liệu (hoặc theo vải chính)
 * lẫn Màu vải cụ thể của chất liệu đó — ảnh mẫu vải tự động đổi theo đúng màu đang chọn.
 */
export function ProductSetItemsField({
  items,
  onChange,
  materials,
  lang,
  mainMaterialId,
  mainMaterialColorId,
  inputClassName: _inputClassName,
}: {
  items: ProductSetItem[];
  onChange: (items: ProductSetItem[]) => void;
  materials: AdminProductMaterialOption[];
  lang: "vi" | "en";
  mainMaterialId?: string | null;
  mainMaterialColorId?: string | null;
  inputClassName?: string;
}) {
  const t = useTranslations("AdminPage.products.set");
  const tProd = useTranslations("AdminPage.products");
  const tMat = useTranslations("AdminPage.products.material");
  const tCare = useTranslations("AdminPage.materials.careCode");
  const locale = useLocale();
  const [confirmRemoveIndex, setConfirmRemoveIndex] = useState<number | null>(null);

  const labelKey = lang === "vi" ? "label" : "labelEn";
  const update = (index: number, patch: Partial<ProductSetItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const canAddMore = items.length < 8;

  return (
    <ol className="relative space-y-0">
      {items.map((item, index) => {
        const isFirst = index === 0;
        const isLast = index === items.length - 1;
        const showLine = !isLast || canAddMore;

        const isInherited = item.materialId === null;
        const resolvedMaterialId = item.materialId ?? mainMaterialId ?? null;
        const effectiveMaterial = materials.find((m) => m.id === resolvedMaterialId) ?? null;
        const effectiveColorId = item.materialColorId ?? (isInherited ? mainMaterialColorId ?? null : null);
        const effectiveColor = effectiveMaterial?.colors.find((c) => c.colorId === effectiveColorId) ?? null;
        const mainColorOnInherited =
          isInherited && mainMaterialColorId
            ? (effectiveMaterial?.colors.find((c) => c.colorId === mainMaterialColorId) ?? null)
            : null;
        const swatchSrc = effectiveColor?.image ?? effectiveMaterial?.cover ?? null;
        const colorNameOf = (c: { name: string; nameEn: string | null }) =>
          locale === "en" && c.nameEn ? c.nameEn : c.name;
        const hasColors = Boolean(effectiveMaterial && effectiveMaterial.colors.length > 0);

        const careCodes = effectiveMaterial ? effectiveMaterial.careCodes.filter(isCareCode) : [];
        const visibleCare = careCodes.slice(0, 4);
        const remainingCare = careCodes.slice(4);

        return (
          <li key={index} className="relative flex gap-3 pb-4">
            {/* Đường dây nối xuống node tiếp theo hoặc nút thêm món */}
            {showLine && (
              <span
                aria-hidden
                className="absolute bottom-0 left-[13px] top-7 w-px bg-[#E4E4E7]"
              />
            )}

            {/* Node tròn số thứ tự dạng timeline */}
            <span
              className={cn(
                "relative z-10 mt-1.5 grid size-7 shrink-0 select-none place-items-center rounded-full font-mono text-xs font-semibold",
                isFirst
                  ? "border border-[#18181B] bg-[#18181B] text-white shadow-2xs"
                  : "border border-[#E4E4E7] bg-white text-[#18181B]"
              )}
            >
              {index + 1}
            </span>

            {/* Khối nhập liệu từng món: trải đủ chiều ngang, không bị nén */}
            <div className="min-w-0 flex-1 space-y-2.5 rounded-xl border border-[#E4E4E7] bg-white p-3">
              {/* Hàng 1: Tên món + Số lượng + Xóa */}
              <div
                className={cn(
                  "flex h-9.5 w-full items-stretch overflow-hidden rounded-lg border border-[#E4E4E7] bg-white transition-[border-color,box-shadow] duration-200 focus-within:border-[#18181B] focus-within:ring-2 focus-within:ring-[#18181B]/8",
                  lang === "vi" && !item.label.trim() && "border-amber-400"
                )}
              >
                <input
                  value={item[labelKey]}
                  onChange={(e) => update(index, { [labelKey]: e.target.value })}
                  placeholder={t(`placeholder.${lang}`)}
                  aria-invalid={lang === "vi" && !item.label.trim()}
                  className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-[#09090B] outline-none placeholder:text-xs placeholder:text-[#A1A1AA]"
                />

                {/* Cụm chỉnh số lượng */}
                <div className="flex shrink-0 select-none items-center border-l border-[#E4E4E7] bg-[#FAFAFA] px-1 text-xs">
                  <span className="pl-1.5 pr-1 font-medium text-[#71717A]">SL:</span>
                  <button
                    type="button"
                    disabled={item.quantity <= 1}
                    onClick={() => update(index, { quantity: Math.max(1, item.quantity - 1) })}
                    className="grid size-6 cursor-pointer place-items-center rounded text-[#71717A] transition-colors hover:bg-[#E4E4E7] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-30"
                    aria-label={t("decreaseQty")}
                  >
                    <Minus size={12} />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={item.quantity}
                    onChange={(e) =>
                      update(index, {
                        quantity: Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 1))),
                      })
                    }
                    aria-label={t("quantity")}
                    className="w-7 bg-transparent text-center font-mono text-sm font-semibold tabular-nums text-[#09090B] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    disabled={item.quantity >= 20}
                    onClick={() => update(index, { quantity: Math.min(20, item.quantity + 1) })}
                    className="grid size-6 cursor-pointer place-items-center rounded text-[#71717A] transition-colors hover:bg-[#E4E4E7] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-30"
                    aria-label={t("increaseQty")}
                  >
                    <Plus size={12} />
                  </button>
                </div>

                {/* Nút xóa món (luôn xác nhận qua dialog) */}
                <button
                  type="button"
                  onClick={() => setConfirmRemoveIndex(index)}
                  aria-label={t("remove")}
                  title={t("remove")}
                  className="grid w-9.5 shrink-0 cursor-pointer place-items-center border-l border-[#E4E4E7] text-[#A1A1AA] transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {/* Hàng 2: Chọn chất liệu + màu vải của chất liệu đó (2 cột cân đối khi vải có bảng màu) */}
              <div className={cn("grid gap-2", hasColors ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
                <AdminFilterSelect
                  label={t("material")}
                  value={item.materialId ?? INHERIT}
                  options={[
                    { value: INHERIT, label: t("materialInherit") },
                    ...materials
                      .filter((m) => m.isActive || m.id === item.materialId)
                      .map((m) => ({ value: m.id, label: m.name })),
                  ]}
                  onChange={(value) => {
                    const nextMaterialId = value === INHERIT ? null : value;
                    const nextResolvedId = nextMaterialId ?? mainMaterialId ?? null;
                    const nextMaterial = materials.find((m) => m.id === nextResolvedId) ?? null;
                    const keepColor = Boolean(
                      item.materialColorId && nextMaterial?.colors.some((c) => c.colorId === item.materialColorId)
                    );
                    update(index, {
                      materialId: nextMaterialId,
                      materialColorId: keepColor ? item.materialColorId : null,
                    });
                  }}
                  className="h-9 w-full text-xs"
                />

                {hasColors && effectiveMaterial && (
                  <AdminFilterSelect
                    label={t("color")}
                    value={item.materialColorId ?? COLOR_DEFAULT}
                    options={[
                      {
                        value: COLOR_DEFAULT,
                        text: mainColorOnInherited
                          ? t("colorInheritNamed", { name: colorNameOf(mainColorOnInherited) })
                          : isInherited
                            ? t("colorInherit")
                            : t("colorAny"),
                        label: mainColorOnInherited ? (
                          <span className="inline-flex items-center gap-1.5">
                            {mainColorOnInherited.hex && (
                              <span
                                aria-hidden
                                className="size-2.5 shrink-0 rounded-full border border-black/15"
                                style={{ backgroundColor: mainColorOnInherited.hex }}
                              />
                            )}
                            <span className="truncate">
                              {t("colorInheritNamed", { name: colorNameOf(mainColorOnInherited) })}
                            </span>
                          </span>
                        ) : isInherited ? (
                          t("colorInherit")
                        ) : (
                          t("colorAny")
                        ),
                      },
                      ...effectiveMaterial.colors.map((c) => {
                        const labelText = colorNameOf(c);
                        return {
                          value: c.colorId,
                          text: labelText,
                          label: (
                            <span className="inline-flex items-center gap-1.5">
                              {c.hex && (
                                <span
                                  aria-hidden
                                  className="size-2.5 shrink-0 rounded-full border border-black/15"
                                  style={{ backgroundColor: c.hex }}
                                />
                              )}
                              <span className="truncate">{labelText}</span>
                            </span>
                          ),
                        };
                      }),
                    ]}
                    onChange={(value) =>
                      update(index, { materialColorId: value === COLOR_DEFAULT ? null : value })
                    }
                    className="h-9 w-full text-xs"
                  />
                )}
              </div>

              {/* Hàng 3: Tóm tắt vải gọn 1 hàng — ảnh mẫu tự đổi theo màu đang chọn */}
              {effectiveMaterial && (
                <div className="flex items-center gap-2.5 rounded-lg bg-[#FAFAFA] px-2.5 py-2 text-xs">
                  <MaterialSwatch
                    src={swatchSrc}
                    className="size-9 shrink-0 rounded-md border border-black/5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CompositionBar
                        items={effectiveMaterial.composition.flatMap((c) =>
                          isFiber(c.fiber) ? [{ fiber: c.fiber, percent: c.percent }] : []
                        )}
                        className="min-w-0 flex-1 [&_p]:mt-0.5 [&_p]:text-2xs"
                      />
                      {effectiveColor && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-2xs font-medium text-[#27272A]">
                          {effectiveColor.hex && (
                            <span
                              aria-hidden
                              className="size-2 shrink-0 rounded-full border border-black/15"
                              style={{ backgroundColor: effectiveColor.hex }}
                            />
                          )}
                          <span>{colorNameOf(effectiveColor)}</span>
                        </span>
                      )}
                      {isInherited && (
                        <span className="shrink-0 rounded bg-[#E4E4E7] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                          {t("inheritedFromMain")}
                        </span>
                      )}
                    </div>
                  </div>
                  {careCodes.length > 0 && (
                    <div className="hidden shrink-0 items-center gap-1 sm:flex" aria-label={tMat("care")}>
                      {visibleCare.map((code) => {
                        const Icon = CARE_ICONS[code];
                        return (
                          <AdminTooltip key={code} content={tCare(code)}>
                            <span
                              role="img"
                              aria-label={tCare(code)}
                              className="grid size-5 place-items-center rounded-full border border-[#D4D4D8] bg-white text-[#3F3F46]"
                            >
                              <Icon size={10} aria-hidden />
                            </span>
                          </AdminTooltip>
                        );
                      })}
                      {remainingCare.length > 0 && (
                        <AdminTooltip content={remainingCare.map((c) => tCare(c)).join(" · ")}>
                          <span
                            role="img"
                            aria-label={t("careNotesCount", { count: remainingCare.length })}
                            className="grid size-5 cursor-default select-none place-items-center rounded-full border border-[#D4D4D8] bg-white font-mono text-[11px] font-semibold text-[#52525B]"
                          >
                            +
                          </span>
                        </AdminTooltip>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}

      {/* Điểm nối cuối cùng: Nút thêm món */}
      {canAddMore && (
        <li className="relative flex gap-3 pt-0.5">
          <button
            type="button"
            onClick={() =>
              onChange([...items, { label: "", labelEn: "", quantity: 1, materialId: null, materialColorId: null }])
            }
            className="group flex cursor-pointer items-center gap-3 text-left focus-visible:outline-none"
          >
            <span className="relative z-10 grid size-7 shrink-0 place-items-center rounded-full border border-dashed border-[#D4D4D8] bg-white text-[#71717A] transition-colors group-hover:border-[#18181B] group-hover:bg-[#FAFAFA] group-hover:text-[#18181B]">
              <Plus size={13} aria-hidden />
            </span>
            <span className="text-sm font-medium text-[#71717A] transition-colors group-hover:text-[#18181B]">
              {t("add")}
            </span>
          </button>
        </li>
      )}

      {confirmRemoveIndex !== null && (
        <AdminConfirmActionDialog
          open
          onOpenChange={(open) => {
            if (!open) setConfirmRemoveIndex(null);
          }}
          tone="danger"
          title={tProd("confirm.deleteSetItemTitle", {
            name:
              items[confirmRemoveIndex]?.[labelKey]?.trim() ||
              items[confirmRemoveIndex]?.label?.trim() ||
              `#${confirmRemoveIndex + 1}`,
          })}
          description={tProd("confirm.deleteSetItemDesc")}
          cancelLabel={tProd("confirm.cancel")}
          confirmLabel={tProd("confirm.deleteConfirm")}
          onConfirm={() => {
            onChange(items.filter((_, i) => i !== confirmRemoveIndex));
            setConfirmRemoveIndex(null);
          }}
        />
      )}
    </ol>
  );
}

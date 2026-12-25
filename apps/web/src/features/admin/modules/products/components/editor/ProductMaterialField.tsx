"use client";

import { ExternalLink } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminFilterSelect, AdminTooltip } from "@/features/admin/core/ui";
import {
  CARE_ICONS,
  CompositionBar,
  MaterialSwatch,
  MetricBars,
  isCareCode,
  isFiber,
} from "@/features/admin/modules/materials";
import { type AdminProductMaterialOption } from "../../types/products.types";

const NONE = "__none__";

/**
 * Chọn chất liệu chính và màu cụ thể của chất liệu vải đó:
 * - Ảnh mẫu vải tự động đổi theo đúng màu vải đang chọn.
 * - Thông số (thành phần sợi, 5 thanh đo, định mức, bảo quản) kế thừa trực tiếp từ hồ sơ chất liệu.
 */
export function ProductMaterialField({
  value,
  onChange,
  colorId = null,
  onColorChange,
  materials,
  label,
}: {
  value: string | null;
  onChange: (materialId: string | null) => void;
  colorId?: string | null;
  onColorChange?: (colorId: string | null) => void;
  materials: AdminProductMaterialOption[];
  label?: string;
}) {
  const t = useTranslations("AdminPage.products.material");
  const tCare = useTranslations("AdminPage.materials.careCode");
  const locale = useLocale();
  const format = useFormatter();

  const selected = materials.find((m) => m.id === value) ?? null;
  const selectedColor = selected?.colors.find((c) => c.colorId === colorId) ?? null;
  const previewSrc = selectedColor?.image ?? selected?.cover ?? null;

  const careList = selected ? selected.careCodes.filter(isCareCode) : [];
  const hasYield = selected !== null && (selected.metersPerTop !== null || selected.metersPerPants !== null);

  const handleMaterialChange = (next: string) => {
    const nextId = next === NONE ? null : next;
    onChange(nextId);
    if (onColorChange) {
      const nextMaterial = materials.find((m) => m.id === nextId) ?? null;
      const keepColor = Boolean(colorId && nextMaterial?.colors.some((c) => c.colorId === colorId));
      onColorChange(keepColor ? colorId : null);
    }
  };

  return (
    <div className="space-y-3">
      <AdminFilterSelect
        label={label}
        value={value ?? NONE}
        options={[
          { value: NONE, label: t("none") },
          ...materials
            .filter((m) => m.isActive || m.id === value)
            .map((m) => ({ value: m.id, label: `${m.name} · ${m.code}` })),
        ]}
        onChange={handleMaterialChange}
        className="h-10 w-full"
      />

      {selected && (
        <div className="space-y-3 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
          <div className="flex items-stretch gap-4">
            <MaterialSwatch
              src={previewSrc}
              className="w-20 shrink-0 self-stretch rounded-lg border border-black/5"
            />

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
              {/* Hàng 1: Thành phần sợi + link Hồ sơ */}
              <div className="flex items-start justify-between gap-3">
                <CompositionBar
                  items={selected.composition.flatMap((item) =>
                    isFiber(item.fiber) ? [{ fiber: item.fiber, percent: item.percent }] : []
                  )}
                  className="min-w-0 flex-1"
                />
                <Link
                  href={`/admin/catalog/materials/${selected.id}`}
                  target="_blank"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#52525B] transition-colors hover:text-[#09090B] hover:underline"
                >
                  {t("open")} <ExternalLink size={11} aria-hidden />
                </Link>
              </div>

              {/* Hàng 2: 5 thanh đo trải rộng đều — không bị cắt nhãn */}
              <MetricBars metrics={selected.metrics} className="w-full gap-2" />

              {/* Hàng 3: Định mức (trái) & biểu tượng bảo quản (phải) */}
              {(hasYield || careList.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#E4E4E7] pt-2.5">
                  <p className="text-xs text-[#71717A]">
                    {hasYield
                      ? t("yield", {
                          top: selected.metersPerTop !== null ? format.number(selected.metersPerTop) : "—",
                          pants: selected.metersPerPants !== null ? format.number(selected.metersPerPants) : "—",
                        })
                      : ""}
                  </p>
                  {careList.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5" aria-label={t("care")}>
                      {careList.map((code) => {
                        const Icon = CARE_ICONS[code];
                        return (
                          <AdminTooltip key={code} content={tCare(code)}>
                            <span
                              role="img"
                              aria-label={tCare(code)}
                              className="grid size-6 place-items-center rounded-full border border-[#D4D4D8] bg-white text-[#3F3F46]"
                            >
                              <Icon size={12} aria-hidden />
                            </span>
                          </AdminTooltip>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Chọn màu cụ thể của chất liệu vải (nếu chất liệu có bảng màu) */}
          {onColorChange && (
            <div className="border-t border-dashed border-[#E4E4E7] pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#3F3F46]">{t("colorLabel")}</span>
                {selectedColor && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#09090B]">
                    {selectedColor.hex && (
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: selectedColor.hex }}
                      />
                    )}
                    <span>{locale === "en" && selectedColor.nameEn ? selectedColor.nameEn : selectedColor.name}</span>
                  </span>
                )}
              </div>

              {selected.colors.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={t("colorLabel")}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={colorId === null}
                    onClick={() => onColorChange(null)}
                    className={cn(
                      "h-7.5 cursor-pointer rounded-full border px-2.5 text-xs font-medium transition-colors",
                      colorId === null
                        ? "border-[#18181B] bg-[#18181B] text-white"
                        : "border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#A1A1AA] hover:text-[#09090B]"
                    )}
                  >
                    {t("colorAny")}
                  </button>
                  {selected.colors.map((item) => {
                    const active = colorId === item.colorId;
                    const colorLabel = locale === "en" && item.nameEn ? item.nameEn : item.name;
                    return (
                      <button
                        key={item.colorId}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onColorChange(active ? null : item.colorId)}
                        className={cn(
                          "inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
                          active
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#A1A1AA]"
                        )}
                      >
                        {item.hex && (
                          <span
                            aria-hidden
                            className={cn(
                              "size-3 shrink-0 rounded-full border",
                              active ? "border-white/50" : "border-black/15"
                            )}
                            style={{ backgroundColor: item.hex }}
                          />
                        )}
                        <span>{colorLabel}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#71717A]">{t("noColorsConfigured")}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

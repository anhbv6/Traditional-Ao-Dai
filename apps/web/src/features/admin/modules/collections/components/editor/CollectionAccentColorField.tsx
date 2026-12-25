"use client";

import { ArrowUpRight, Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminTooltip } from "@/features/admin/core/ui";
import { type CollectionColorAttribute } from "../../types/collections.types";
import { ACCENT_PRESETS, DEFAULT_ACCENT } from "../../utils/collectionStatusMeta";

interface CollectionAccentColorFieldProps {
  value: string;
  onChange: (hex: string) => void;
  colorAttributes: CollectionColorAttribute[];
}

/** Tính độ sáng tương đối để đặt màu dấu ✓ (trắng / đen) dễ nhìn trên mọi nền màu */
function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 175;
}

/**
 * Chọn màu nhấn cho bộ sưu tập — đồng bộ trực tiếp với bảng màu của module Thuộc tính (nhóm COLOR),
 * kèm bộ chọn màu tùy chỉnh khi mùa cần sắc thái riêng.
 */
export function CollectionAccentColorField({
  value,
  onChange,
  colorAttributes,
}: CollectionAccentColorFieldProps) {
  const t = useTranslations("AdminPage.collections.field");
  const locale = useLocale();
  const normalizedValue = value.trim().toUpperCase();

  const matchedAttribute = colorAttributes.find((c) => c.hex.toUpperCase() === normalizedValue);
  const localizedColorName = (c: CollectionColorAttribute) =>
    locale === "en" && c.nameEn ? c.nameEn : c.name;

  const swatches: Array<{ key: string; hex: string; label: string }> =
    colorAttributes.length > 0
      ? colorAttributes.map((c) => ({
          key: c.id,
          hex: c.hex.toUpperCase(),
          label: `${localizedColorName(c)} · ${c.hex.toUpperCase()}`,
        }))
      : ACCENT_PRESETS.map((hex) => ({
          key: hex,
          hex: hex.toUpperCase(),
          label: hex.toUpperCase(),
        }));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-[#3F3F46]">{t("accent")}</span>
        <Link
          href="/admin/catalog/attributes"
          className="inline-flex items-center gap-1 text-xs text-[#71717A] transition-colors hover:text-[#09090B]"
        >
          {t("accentManageLink")}
          <ArrowUpRight size={12} aria-hidden />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((swatch) => {
          const isSelected = normalizedValue === swatch.hex;
          const light = isLightHex(swatch.hex);
          return (
            <AdminTooltip key={swatch.key} content={swatch.label}>
              <button
                type="button"
                aria-label={swatch.label}
                aria-pressed={isSelected}
                onClick={() => onChange(swatch.hex)}
                className={cn(
                  "grid size-7 shrink-0 cursor-pointer place-items-center rounded-full border ring-offset-2 transition-shadow",
                  light ? "border-[#D4D4D8]" : "border-black/10",
                  isSelected ? "ring-2 ring-[#18181B]" : "hover:ring-2 hover:ring-[#D4D4D8]"
                )}
                style={{ backgroundColor: swatch.hex }}
              >
                {isSelected && (
                  <Check
                    size={13}
                    strokeWidth={2.5}
                    className={light ? "text-[#09090B]" : "text-white"}
                    aria-hidden
                  />
                )}
              </button>
            </AdminTooltip>
          );
        })}

        <label className="ml-1 flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white pl-1.5 pr-2.5 transition-colors hover:border-[#D4D4D8]">
          <input
            type="color"
            value={normalizedValue || DEFAULT_ACCENT}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            aria-label={t("accentCustom")}
            className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
          />
          <span className="max-w-[140px] truncate text-xs font-medium text-[#3F3F46]">
            {matchedAttribute ? localizedColorName(matchedAttribute) : normalizedValue || t("accentNone")}
          </span>
          {matchedAttribute && (
            <span className="font-mono text-2xs uppercase text-[#71717A]">{normalizedValue}</span>
          )}
        </label>

        {normalizedValue && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="cursor-pointer rounded-md px-1.5 py-1 text-xs text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            {t("accentClear")}
          </button>
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ADMIN_SECONDARY_BUTTON_CLASS, AdminFilterSelect, AdminTooltip } from "@/features/admin/core/ui";
import { type CompositionItem } from "../../types/materials.types";
import {
  COMPOSITION_SHADES,
  FIBERS,
  MAX_COMPOSITION_ITEMS,
  compositionTotal,
  type Fiber,
} from "../../utils/materialMeta";
import { CompositionBar } from "../shared/CompositionBar";

/** Các tỉ lệ vải truyền thống phổ biến giúp chọn nhanh một chạm */
const COMPOSITION_PRESETS: { items: CompositionItem[] }[] = [
  { items: [{ fiber: "SILK", percent: 100 }] },
  { items: [{ fiber: "LINEN", percent: 100 }] },
  { items: [{ fiber: "COTTON", percent: 100 }] },
  {
    items: [
      { fiber: "SILK", percent: 95 },
      { fiber: "SPANDEX", percent: 5 },
    ],
  },
  {
    items: [
      { fiber: "SILK", percent: 70 },
      { fiber: "COTTON", percent: 30 },
    ],
  },
  {
    items: [
      { fiber: "LINEN", percent: 80 },
      { fiber: "COTTON", percent: 20 },
    ],
  },
];

/**
 * Chọn công thức, thêm sợi và chỉnh tỉ lệ trên một danh sách gọn.
 */
export function MaterialCompositionField({
  items,
  onChange,
}: {
  items: CompositionItem[];
  onChange: (items: CompositionItem[]) => void;
}) {
  const t = useTranslations("AdminPage.materials");
  const total = compositionTotal(items);
  const used = new Set(items.map((item) => item.fiber));
  const availableFibers = FIBERS.filter((fiber) => !used.has(fiber));
  const activePreset = COMPOSITION_PRESETS.findIndex((preset) =>
    items.length === preset.items.length && preset.items.every((part) => items.some((item) => item.fiber === part.fiber && item.percent === part.percent))
  );

  // State đệm cho giá trị nhập đang gõ (để không bị ép số khi người dùng xóa hết)
  const [draftPercents, setDraftPercents] = useState<Record<string, string>>({});

  const handlePercentChange = (fiber: Fiber, rawValue: string) => {
    setDraftPercents((prev) => ({ ...prev, [fiber]: rawValue }));
    if (rawValue.trim() === "") return;
    const num = Number(rawValue);
    if (!Number.isNaN(num) && num >= 1 && num <= 100) {
      onChange(items.map((item) => (item.fiber === fiber ? { ...item, percent: Math.round(num) } : item)));
    }
  };

  const handlePercentBlur = (fiber: Fiber) => {
    const draft = draftPercents[fiber];
    if (draft !== undefined) {
      const num = Number(draft);
      const safe = Number.isFinite(num) ? Math.max(1, Math.min(100, Math.round(num))) : 1;
      onChange(items.map((item) => (item.fiber === fiber ? { ...item, percent: safe } : item)));
      setDraftPercents((prev) => {
        const next = { ...prev };
        delete next[fiber];
        return next;
      });
    }
  };

  const stepPercent = (index: number, delta: number) => {
    const item = items[index];
    const target = item.percent + delta;
    const safe = Math.max(1, Math.min(100, target));
    onChange(items.map((it, i) => (i === index ? { ...it, percent: safe } : it)));
  };

  const removeFiber = (fiber: Fiber) => {
    setDraftPercents((previous) => {
      const next = { ...previous };
      delete next[fiber];
      return next;
    });
    onChange(items.filter((item) => item.fiber !== fiber));
  };

  const addFiber = (fiber: Fiber) => {
    if (items.length >= MAX_COMPOSITION_ITEMS || used.has(fiber)) return;
    const remaining = 100 - total;
    const defaultPercent = remaining > 0 ? remaining : 5;
    onChange([...items, { fiber, percent: defaultPercent }]);
  };

  /** Bù số % còn thiếu vào một sợi chỉ định */
  const balanceIntoFiber = (targetFiber: Fiber) => {
    const diff = 100 - total;
    if (diff === 0) return;
    onChange(
      items.map((item) => {
        if (item.fiber === targetFiber) {
          return { ...item, percent: Math.max(1, item.percent + diff) };
        }
        return item;
      })
    );
  };

  /** Cân bằng tỉ lệ, ưu tiên sợi lớn nhất và giữ ít nhất 1% mỗi sợi. */
  const autoBalanceMainFiber = () => {
    if (items.length === 0 || total === 100) return;
    const next = items.map((item) => ({ ...item }));
    const ordered = [...next].sort((a, b) => b.percent - a.percent);
    if (total < 100) {
      ordered[0].percent += 100 - total;
    } else {
      let excess = total - 100;
      for (const item of ordered) {
        const reduction = Math.min(excess, item.percent - 1);
        item.percent -= reduction;
        excess -= reduction;
        if (excess === 0) break;
      }
    }
    setDraftPercents({});
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <AdminFilterSelect
          value={activePreset < 0 ? "" : String(activePreset)}
          placeholder={t("composition.presetPlaceholder")}
          options={COMPOSITION_PRESETS.map(({ items: preset }, index) => ({
            value: String(index),
            label: preset.map(({ fiber, percent }) => `${percent}% ${t(`fiber.${fiber}`)}`).join(" · "),
          }))}
          onChange={(value) => {
            const preset = COMPOSITION_PRESETS[Number(value)];
            if (!preset) return;
            setDraftPercents({});
            onChange(preset.items.map((item) => ({ ...item })));
          }}
        />
        <AdminFilterSelect<Fiber | "">
          value=""
          placeholder={t("composition.add")}
          options={availableFibers.map((fiber) => ({ value: fiber, label: t(`fiber.${fiber}`) }))}
          disabled={items.length >= MAX_COMPOSITION_ITEMS || availableFibers.length === 0}
          onChange={(fiber) => { if (fiber) addFiber(fiber); }}
        />
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#E4E4E7] px-3 py-5 text-center text-sm text-[#71717A]">
          {t("composition.empty")}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7]">
          <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-xs font-medium text-[#71717A]">
            <span>{t("composition.fiber")}</span>
            <span>{t("composition.percent")}</span>
          </div>
          <div className="divide-y divide-dashed divide-[#E4E4E7]">
            {items.map((item, index) => {
              const fiberName = t(`fiber.${item.fiber}`);
              const remaining = 100 - total;
              return (
                <div key={item.fiber} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={cn("size-2.5 shrink-0 rounded-full", COMPOSITION_SHADES[index % COMPOSITION_SHADES.length])} />
                    <span className="text-sm font-medium text-[#09090B]">{fiberName}</span>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    {remaining > 0 && items.length > 1 && (
                      <AdminTooltip content={t("composition.topUpTitle", { remaining, fiber: fiberName })}>
                        <button type="button" onClick={() => balanceIntoFiber(item.fiber)} className="cursor-pointer rounded-md px-1.5 py-1 font-mono text-xs font-medium text-emerald-700 hover:bg-emerald-50">
                          +{remaining}%
                        </button>
                      </AdminTooltip>
                    )}
                    <div className="flex items-center overflow-hidden rounded-lg border border-[#E4E4E7] bg-white focus-within:border-[#18181B] focus-within:ring-2 focus-within:ring-[#18181B]/8">
                      <button
                        type="button"
                        disabled={item.percent <= 1}
                        onClick={() => stepPercent(index, -5)}
                        aria-label={`${t("composition.decrease")} ${fiberName}`}
                        className="grid size-8 shrink-0 cursor-pointer place-items-center text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Minus size={13} aria-hidden />
                      </button>
                      <div className="flex items-center gap-0.5 border-x border-[#E4E4E7] px-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`${t("composition.percent")} ${fiberName}`}
                          value={draftPercents[item.fiber] ?? String(item.percent)}
                          onChange={(event) => handlePercentChange(item.fiber, event.target.value)}
                          onBlur={() => handlePercentBlur(item.fiber)}
                          className="h-8 w-9 bg-transparent text-right font-mono text-sm font-semibold tabular-nums text-[#09090B] focus:outline-none"
                        />
                        <span className="text-xs text-[#71717A]">%</span>
                      </div>
                      <button
                        type="button"
                        disabled={item.percent >= 100}
                        onClick={() => stepPercent(index, 5)}
                        aria-label={`${t("composition.increase")} ${fiberName}`}
                        className="grid size-8 shrink-0 cursor-pointer place-items-center text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Plus size={13} aria-hidden />
                      </button>
                    </div>
                    <AdminTooltip content={t("composition.remove")}>
                      <button
                        type="button"
                        onClick={() => removeFiber(item.fiber)}
                        aria-label={`${t("composition.remove")} ${fiberName}`}
                        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#71717A] transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X size={15} aria-hidden />
                      </button>
                    </AdminTooltip>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="space-y-2 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA] px-3 py-3">
            <CompositionBar items={items} showLabel={false} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={cn("flex flex-wrap items-center gap-1.5 text-xs", total === 100 ? "text-emerald-700" : total < 100 ? "text-amber-700" : "text-rose-600")}>
                <span className="font-semibold tabular-nums">{t("composition.total", { total })}</span>
                {total < 100 && <span>{t("composition.remaining", { count: 100 - total })}</span>}
                {total > 100 && <span>{t("composition.overflow", { count: total - 100 })}</span>}
              </div>
              {total !== 100 && (
                <button type="button" onClick={autoBalanceMainFiber} className={cn(ADMIN_SECONDARY_BUTTON_CLASS, "h-8 px-2.5 text-xs")}>
                  {t("composition.autoBalance")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

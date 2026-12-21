"use client";

import { useState } from "react";
import { CalendarDays, Check, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useTodayTodos } from "../hooks/useTodayTodos";
import { AdminMiniCalendar } from "./AdminMiniCalendar";

/**
 * Nội dung popover lịch tháng + việc cần làm hôm nay (mở từ nút nổi góc dưới phải).
 */
export function AdminTodayNotes({ onClose }: { onClose?: () => void }) {
  const t = useTranslations("AdminPage.todayNotes");
  const format = useFormatter();
  const { items, add, toggle, remove, clearDone } = useTodayTodos();
  const [draft, setDraft] = useState("");
  const doneCount = items.filter((item) => item.done).length;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    add(draft);
    setDraft("");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {onClose && (
        <>
          <header className="flex items-center gap-3 px-4 py-3 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#E4E4E7] text-[#52525B]">
              <CalendarDays size={16} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold text-[#09090B]">{t("title")}</h2>
              <p className="truncate text-xs capitalize text-[#71717A]">
                {format.dateTime(new Date(), { weekday: "long", day: "numeric", month: "numeric" })}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
            >
              <X size={17} aria-hidden />
            </button>
          </header>
          <div aria-hidden className="mx-4 border-t border-dashed border-[#E4E4E7]" />
        </>
      )}

      <AdminMiniCalendar />

      <div aria-hidden className="mx-4 border-t border-dashed border-[#E4E4E7]" />

      {/* Phần việc hôm nay nối ngay dưới lịch, cùng một thẻ */}
      <div className="flex items-baseline gap-2 px-4 pt-3">
        <h3 className="text-sm font-semibold text-[#09090B]">{t("title")}</h3>
        {!onClose && (
          <p className="min-w-0 flex-1 truncate text-xs capitalize text-[#71717A]">
            {format.dateTime(new Date(), { weekday: "long", day: "numeric", month: "numeric" })}
          </p>
        )}
        {items.length > 0 && (
          <span className="ml-auto font-mono text-xs font-semibold tabular-nums text-[#71717A]">
            {doneCount}/{items.length}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex gap-2 px-4 pt-2.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={200}
          aria-label={t("placeholder")}
          placeholder={t("placeholder")}
          className="h-9 min-w-0 flex-1 rounded-xl border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] outline-none placeholder:text-xs placeholder:text-[#A1A1AA] focus:border-[#18181B]"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-9 shrink-0 cursor-pointer rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm font-medium text-[#09090B] transition-colors hover:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:text-[#A1A1AA]"
        >
          {t("add")}
        </button>
      </form>

      {items.length === 0 ? (
        <p className="grid flex-1 place-items-center px-6 py-6 text-center text-xs text-[#A1A1AA]">{t("empty")}</p>
      ) : (
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
          {items.map((item) => (
            <li key={item.id} className="group flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[#F4F4F5]">
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                aria-label={item.text}
                onClick={() => toggle(item.id)}
                className={cn(
                  "mt-0.5 grid size-4 shrink-0 cursor-pointer place-items-center rounded border transition-colors",
                  item.done
                    ? "border-[#18181B] bg-[#18181B] text-white"
                    : "border-[#D4D4D8] bg-white hover:border-[#71717A]"
                )}
              >
                {item.done && <Check size={12} strokeWidth={3} aria-hidden />}
              </button>
              <span
                className={cn(
                  "min-w-0 flex-1 break-words text-sm leading-5",
                  item.done ? "text-[#A1A1AA] line-through" : "text-[#09090B]"
                )}
              >
                {item.text}
              </span>
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label={t("remove")}
                className="mt-0.5 shrink-0 cursor-pointer rounded text-[#A1A1AA] opacity-0 transition-opacity hover:text-[#09090B] focus-visible:opacity-100 group-hover:opacity-100"
              >
                <X size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {doneCount > 0 && (
        <div className="border-t border-dashed border-[#E4E4E7] px-4 py-2.5">
          <button
            type="button"
            onClick={clearDone}
            className="cursor-pointer text-xs text-[#71717A] transition-colors hover:text-[#09090B]"
          >
            {t("clearDone", { count: doneCount })}
          </button>
        </div>
      )}
    </div>
  );
}

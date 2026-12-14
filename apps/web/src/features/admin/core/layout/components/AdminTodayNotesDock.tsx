"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { AdminTooltip } from "../../ui";
import { useTodayTodos } from "../hooks/useTodayTodos";
import { AdminTodayNotes } from "./AdminTodayNotes";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Nút lịch & việc hôm nay nổi góc dưới phải (ngay trên nút trợ lý AI).
 * Bấm mở popover nổi; tự đóng khi bấm ra ngoài popover hoặc nhấn Escape.
 */
export function AdminTodayNotesDock() {
  const t = useTranslations("AdminPage.todayNotes");
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const { items } = useTodayTodos();
  const pendingCount = items.filter((item) => !item.done).length;

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return (
    <AnimatePresence initial={false}>
      {isOpen ? (
        <motion.section
          key="today-notes-panel"
          ref={panelRef}
          role="dialog"
          aria-label={t("title")}
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="admin-shell fixed inset-0 z-50 flex h-dvh origin-bottom-right flex-col bg-white sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[min(620px,calc(100dvh-2.5rem))] sm:w-[340px] sm:rounded-2xl sm:border sm:border-[#E4E4E7] sm:shadow-[0_24px_48px_-24px_rgba(9,9,11,0.35)]"
        >
          <AdminTodayNotes onClose={() => setIsOpen(false)} />
        </motion.section>
      ) : (
        <AdminTooltip key="today-notes-button" content={t("open")} side="left">
          <motion.button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={t("open")}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+3.75rem)] right-4 z-40 grid size-12 cursor-pointer place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#18181B] shadow-[0_12px_24px_-12px_rgba(9,9,11,0.35)] outline-none transition-colors hover:bg-[#F4F4F5] focus-visible:ring-4 focus-visible:ring-[#18181B]/15 sm:bottom-[4.75rem] sm:right-5"
          >
            <CalendarDays size={20} strokeWidth={1.8} aria-hidden />
            {pendingCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-[#18181B] px-1 font-mono text-2xs leading-4 font-semibold text-white">
                {pendingCount > 9 ? "9+" : pendingCount}
              </span>
            )}
          </motion.button>
        </AdminTooltip>
      )}
    </AnimatePresence>
  );
}

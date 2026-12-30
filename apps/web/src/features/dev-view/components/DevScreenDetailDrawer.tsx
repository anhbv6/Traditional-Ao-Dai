"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, X } from "lucide-react";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  DEV_AREAS,
  DEV_PRIORITY_META,
  DEV_STATUS_META,
  DEV_TRACK_META,
} from "../data/devInventoryData";
import type { DevScreenItem, DevTrack } from "../types/devView.types";

interface DevScreenDetailDrawerProps {
  screen: DevScreenItem | null;
  checked: Record<string, boolean>;
  note: string;
  onToggleTodo: (todoId: string) => void;
  onChangeNote: (screenId: string, note: string) => void;
  onClose: () => void;
}

type DrawerWorkFilter = "all" | "pending" | "done";

const TRACKS: readonly DevTrack[] = ["fe", "be", "cms"];

/**
 * Ngăn trượt xem chi tiết một màn hình trong /dev-view:
 * - Khóa scroll trang nền + gắn `data-lenis-prevent` + `overscroll-contain` để cuộn mượt hoàn toàn bên trong ngăn.
 * - Hiển thị cả đầu mục ĐÃ HOÀN THÀNH ổn thỏa lẫn đầu mục CÒN CẦN LÀM chia rõ FE · BE · CMS.
 */
export function DevScreenDetailDrawer({
  screen,
  checked,
  note,
  onToggleTodo,
  onChangeNote,
  onClose,
}: DevScreenDetailDrawerProps) {
  const [workFilter, setWorkFilter] = useState<DrawerWorkFilter>("all");

  // Khóa scroll trang nền và đóng bằng phím Escape khi ngăn chi tiết đang mở
  useEffect(() => {
    if (!screen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [screen, onClose]);

  if (!screen) return null;

  const statusMeta = DEV_STATUS_META[screen.status];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end overscroll-none"
      data-lenis-prevent
    >
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={screen.name}
        data-lenis-prevent
        className="relative z-10 flex h-dvh max-h-dvh w-full max-w-2xl flex-col overflow-hidden border-l border-[#E4E4E7] bg-[#FAFAFA] shadow-2xl"
      >
        {/* Đầu ngăn (cố định) */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E4E4E7] bg-white px-5 py-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 text-2xs font-medium text-[#52525B]">
                {DEV_AREAS[screen.area].short} · {screen.group}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-medium",
                  statusMeta.badgeClass
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dotClass)} />
                {statusMeta.label}
              </span>
            </div>
            <h2 className="truncate text-lg font-semibold text-[#09090B]">{screen.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <code className="text-2xs text-[#71717A]">{screen.route}</code>
              {screen.href && (
                <Link
                  href={screen.href}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-2xs font-medium text-[#09090B] underline underline-offset-2 hover:text-[#52525B]"
                >
                  Mở màn này
                  <ExternalLink size={12} />
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Vùng cuộn độc lập bên trong Drawer */}
        <div
          data-lenis-prevent
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-sm"
        >
          <section className="space-y-2 rounded-xl border border-[#E4E4E7] bg-white p-4">
            <h3 className="text-body font-semibold text-[#09090B]">Trọng tâm màn hình</h3>
            <p className="leading-relaxed text-[#27272A]">{screen.summary}</p>
            <div className="border-t border-dashed border-[#E4E4E7] pt-2.5 text-xs text-[#71717A]">
              <strong className="font-medium text-[#09090B]">Nguồn dữ liệu:</strong> {screen.dataSource}
            </div>
          </section>

          <section className="space-y-2 rounded-xl border border-[#E4E4E7] bg-white p-4">
            <h3 className="text-body font-semibold text-[#09090B]">Chức năng chính hiện có</h3>
            <ul className="space-y-1.5 text-sm text-[#3F3F46]">
              {screen.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#18181B]" />
                  <span className="leading-relaxed">{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-body font-semibold text-[#09090B]">Đầu mục kỹ thuật (FE · BE · CMS)</h3>
              <div className="flex items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white p-0.5">
                {[
                  { id: "all" as const, label: "Tất cả" },
                  { id: "pending" as const, label: "Cần làm" },
                  { id: "done" as const, label: "Đã xong" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setWorkFilter(opt.id)}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-2xs font-medium transition-colors",
                      workFilter === opt.id
                        ? "bg-[#18181B] text-white"
                        : "text-[#71717A] hover:text-[#09090B]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {TRACKS.map((track) => {
              const items = screen.work[track];
              const pendingItems = items.filter((item) => !item.completed);
              const doneItems = items.filter((item) => item.completed);
              const trackMeta = DEV_TRACK_META[track];

              const showPending = workFilter !== "done" ? pendingItems : [];
              const showDone = workFilter !== "pending" ? doneItems : [];
              const openPendingCount = pendingItems.filter((item) => !checked[item.id]).length;

              return (
                <div key={track} className="space-y-2.5 rounded-xl border border-[#E4E4E7] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-[#09090B]">
                      <span className={cn("h-2 w-2 rounded-full", trackMeta.dotClass)} />
                      {trackMeta.title}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-2xs tabular-nums">
                      <span className="text-emerald-700">✓ {doneItems.length + (pendingItems.length - openPendingCount)} xong</span>
                      {openPendingCount > 0 && (
                        <span className="text-amber-700">· {openPendingCount} cần làm</span>
                      )}
                    </div>
                  </div>

                  {showPending.length === 0 && showDone.length === 0 ? (
                    <p className="text-xs text-[#71717A]">
                      {items.length === 0
                        ? `Không áp dụng hạng mục ${trackMeta.label} cho màn này.`
                        : workFilter === "pending"
                          ? `Không còn việc cần làm ở mục ${trackMeta.label}.`
                          : `Chưa có hạng mục đã hoàn thành ở mục ${trackMeta.label}.`}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {/* Việc còn cần làm (xếp lên trên, cho phép tích tay) */}
                      {showPending.map((item) => {
                        const isChecked = Boolean(checked[item.id]);
                        const priorityMeta = DEV_PRIORITY_META[item.priority ?? "medium"];
                        return (
                          <label
                            key={item.id}
                            className={cn(
                              "flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-200/70 bg-amber-50/40 p-2.5 transition-opacity",
                              isChecked && "border-[#E4E4E7] bg-[#FAFAFA] opacity-65"
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => onToggleTodo(item.id)}
                              className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#18181B]"
                            />
                            <span
                              className={cn(
                                "flex-1 text-sm leading-relaxed text-[#18181B]",
                                isChecked && "text-[#71717A] line-through"
                              )}
                            >
                              {item.text}
                            </span>
                            <span
                              className={cn(
                                "shrink-0 rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 text-2xs font-medium",
                                priorityMeta.textClass
                              )}
                            >
                              {priorityMeta.label}
                            </span>
                          </label>
                        );
                      })}

                      {/* Việc đã hoàn thành ổn thỏa trong codebase */}
                      {showDone.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start gap-2.5 rounded-lg border border-emerald-200/60 bg-emerald-50/35 p-2.5"
                        >
                          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                          <span className="flex-1 text-sm leading-relaxed text-[#27272A]">{item.text}</span>
                          <span className="shrink-0 rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-2xs font-medium text-emerald-700">
                            Đã xong
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          <section className="space-y-2 rounded-xl border border-[#E4E4E7] bg-white p-4">
            <label htmlFor="dev-view-note" className="block text-sm font-semibold text-[#09090B]">
              Ghi chú kiểm soát của bạn (tự lưu trên trình duyệt)
            </label>
            <textarea
              id="dev-view-note"
              rows={3}
              value={note}
              onChange={(event) => onChangeNote(screen.id, event.target.value)}
              placeholder="Ghi chú riêng cho màn này: người phụ trách, mốc bàn giao, điểm cần kiểm thử..."
              className="w-full rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
          </section>
        </div>
      </aside>
    </div>
  );
}

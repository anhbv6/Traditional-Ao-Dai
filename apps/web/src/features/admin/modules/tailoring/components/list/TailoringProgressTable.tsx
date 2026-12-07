"use client";

import { useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowRight, ChevronLeft, OctagonX } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminPaginationBar, AdminTooltip } from "@/features/admin/core/ui";
import { TAILORING_STAGES, type TailoringItem, type TailoringOrder, type TailoringStage } from "../../types/tailoring.types";
import { daysBetween, nextStage, stageIndex, toShopDayKey, type TailoringInsight } from "../../utils/tailoringInsight";
import { DueText, SignalText, StageTrack } from "../shared/TailoringParts";

/**
 * Khuôn cột: Đơn · món (kèm hạn gọn) | Nút lùi trái | 6 công đoạn (kéo được) | Nút tiến phải.
 * Dành nhiều bề rộng cho cột đơn và nút tiến ở cuối dòng để chữ và mũi tên không bị cắt.
 */
const ROW_GRID =
  "@4xl:grid @4xl:grid-cols-[minmax(220px,1.5fr)_28px_repeat(6,minmax(56px,1fr))_minmax(154px,auto)] @4xl:items-center";
const WORKSHOP_ACTIVE_STATUSES = new Set(["CONFIRMED", "IN_PRODUCTION"]);

const STAGE_COUNT = TAILORING_STAGES.length;
const TRACK_INSET_PERCENT = 100 / (STAGE_COUNT * 2); // 8.333% — tâm cột đầu và cột cuối

function stagePercent(index: number): number {
  return ((index + 0.5) / STAGE_COUNT) * 100;
}

export interface ProgressRow {
  order: TailoringOrder;
  insight: TailoringInsight;
}

interface TailoringProgressTableProps {
  rows: ProgressRow[];
  stageCounts: Record<TailoringStage, number>;
  activeStage: TailoringStage | null;
  onStageChange: (stage: TailoringStage | null) => void;
  todayKey: string;
  pendingItemId: string | null;
  onMoveStage: (item: TailoringItem, stage: TailoringStage) => void;
  empty: string;
  pagination: {
    page: number;
    pageSize: number;
    onPageChange: (page: number) => void;
    pageSizeOptions: number[];
    onPageSizeChange: (size: number) => void;
  };
}

interface DraggableTrackProps {
  item: TailoringItem;
  current: number;
  daysInStage: number;
  canMove: boolean;
  cancelled: boolean;
  isPending: boolean;
  activeStage: TailoringStage | null;
  onMoveStage: (item: TailoringItem, stage: TailoringStage) => void;
}

/**
 * Dây 6 công đoạn kéo thả trực tiếp (trên khung `@4xl`):
 * - Kéo chấm tròn hoặc bấm trực tiếp vào bất kỳ mốc nào để nhảy tới công đoạn tương ứng.
 * - Khi đang kéo, vạch đen và chấm xem trước bám theo tay/chuột và hiện nhãn công đoạn mục tiêu.
 */
function DraggableStageTrack({
  item,
  current,
  daysInStage,
  canMove,
  cancelled,
  isPending,
  activeStage,
  onMoveStage,
}: DraggableTrackProps) {
  const t = useTranslations("AdminPage.tailoring");
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ hoverIndex: number; percent: number } | null>(null);

  const resolveFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return { hoverIndex: current, percent: stagePercent(current) };
    const ratio = (clientX - rect.left) / rect.width;
    const rawIndex = Math.max(0, Math.min(STAGE_COUNT - 1, ratio * STAGE_COUNT - 0.5));
    const hoverIndex = Math.round(rawIndex);
    const percent = Math.max(TRACK_INSET_PERCENT, Math.min(100 - TRACK_INSET_PERCENT, ratio * 100));
    return { hoverIndex, percent };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canMove || isPending || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag(resolveFromClientX(event.clientX));
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    setDrag(resolveFromClientX(event.clientX));
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, commit: boolean) => {
    if (!drag) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const targetIndex = commit ? resolveFromClientX(event.clientX).hoverIndex : current;
    setDrag(null);
    if (commit && targetIndex !== current) {
      onMoveStage(item, TAILORING_STAGES[targetIndex]);
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!canMove || isPending) return;
    if (event.key === "ArrowLeft" && current > 0) {
      event.preventDefault();
      onMoveStage(item, TAILORING_STAGES[current - 1]);
    } else if (event.key === "ArrowRight" && current < STAGE_COUNT - 1) {
      event.preventDefault();
      onMoveStage(item, TAILORING_STAGES[current + 1]);
    }
  };

  const shownIndex = drag ? drag.hoverIndex : current;
  const shownStage = TAILORING_STAGES[shownIndex];
  const fillPercent = drag ? drag.percent : stagePercent(current);

  return (
    <div
      ref={trackRef}
      tabIndex={canMove && !isPending ? 0 : undefined}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishDrag(event, true)}
      onPointerCancel={(event) => finishDrag(event, false)}
      role={canMove ? "slider" : undefined}
      aria-label={canMove ? t("trackLabel", { stage: t(`stage.${shownStage}`) }) : undefined}
      aria-valuemin={canMove ? 1 : undefined}
      aria-valuemax={canMove ? STAGE_COUNT : undefined}
      aria-valuenow={canMove ? shownIndex + 1 : undefined}
      aria-valuetext={canMove ? t(`stage.${shownStage}`) : undefined}
      className={cn(
        "relative hidden h-12 select-none touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]/15 @4xl:col-span-6 @4xl:block",
        canMove && !isPending && "cursor-grab active:cursor-grabbing",
        isPending && "cursor-wait opacity-60"
      )}
    >
      {/* Tô nền nhẹ cho cột đang được lọc */}
      <div className="pointer-events-none absolute inset-0 grid grid-cols-6">
        {TAILORING_STAGES.map((stage) => (
          <div key={stage} className={cn(activeStage === stage && "bg-[#FAFAFA]")} />
        ))}
      </div>

      {/* Đường ray nền xám */}
      <span
        aria-hidden
        style={{ left: `${TRACK_INSET_PERCENT}%`, right: `${TRACK_INSET_PERCENT}%` }}
        className="pointer-events-none absolute top-1/2 h-0.5 -translate-y-1/2 bg-[#E4E4E7]"
      />

      {/* Đường tiến độ đã qua / đang kéo */}
      <span
        aria-hidden
        style={{ left: `${TRACK_INSET_PERCENT}%`, width: `${Math.max(0, fillPercent - TRACK_INSET_PERCENT)}%` }}
        className={cn(
          "pointer-events-none absolute top-1/2 h-0.5 -translate-y-1/2",
          !drag && "transition-[width] duration-200",
          cancelled ? "bg-[#A1A1AA]" : "bg-[#18181B]"
        )}
      />

      {/* 6 mốc chấm dọc theo dây */}
      {TAILORING_STAGES.map((stage, index) => {
        const isPassed = index < shownIndex;
        const isActive = !drag && index === current;
        return (
          <span
            key={stage}
            aria-hidden
            style={{ left: `${stagePercent(index)}%` }}
            className={cn(
              "pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform",
              isActive
                ? cn(
                    "size-3 ring-4 ring-white",
                    cancelled ? "bg-[#A1A1AA]" : stage === "COMPLETED" ? "bg-emerald-500" : "bg-[#18181B]"
                  )
                : isPassed
                  ? cn("size-1.5", cancelled ? "bg-[#A1A1AA]" : "bg-[#18181B]")
                  : drag && index === drag.hoverIndex
                    ? "size-2.5 bg-[#18181B]/35"
                    : "size-1.5 bg-[#E4E4E7]"
            )}
          />
        );
      })}

      {/* Chấm đang kéo theo vị trí con trỏ */}
      {drag && (
        <span
          aria-hidden
          style={{ left: `${drag.percent}%` }}
          className="pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#18181B] shadow-xs ring-4 ring-white"
        />
      )}

      {/* Nhãn dưới chấm: lúc kéo hiện tên công đoạn mục tiêu, bình thường hiện số ngày ở công đoạn hiện tại */}
      {drag ? (
        <span
          style={{ left: `${drag.percent}%` }}
          className="pointer-events-none absolute top-[calc(50%+10px)] -translate-x-1/2 whitespace-nowrap rounded bg-[#18181B] px-1.5 py-0.5 text-2xs font-medium text-white shadow-2xs"
        >
          {t(`stage.${shownStage}`)}
        </span>
      ) : (
        item.status !== "COMPLETED" && (
          <span
            style={{ left: `${stagePercent(current)}%` }}
            className="pointer-events-none absolute top-[calc(50%+10px)] -translate-x-1/2 whitespace-nowrap font-mono text-2xs tabular-nums text-[#71717A]"
          >
            {t("table.daysIn", { days: daysInStage })}
          </span>
        )
      )}
    </div>
  );
}

/**
 * Bảng theo tiến trình: mỗi dòng một món may, dây 6 công đoạn kéo thả trực tiếp + nút lùi/tiến ở 2 đầu dây.
 */
export function TailoringProgressTable({
  rows,
  stageCounts,
  activeStage,
  onStageChange,
  todayKey,
  pendingItemId,
  onMoveStage,
  empty,
  pagination,
}: TailoringProgressTableProps) {
  const t = useTranslations("AdminPage.tailoring");

  const displayedRows = useMemo(() => {
    const start = (pagination.page - 1) * pagination.pageSize;
    return rows.slice(start, start + pagination.pageSize);
  }, [rows, pagination.page, pagination.pageSize]);

  const advanceButton = (item: TailoringItem, next: TailoringStage) => (
    <button
      type="button"
      disabled={pendingItemId === item.id}
      onClick={() => onMoveStage(item, next)}
      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B] disabled:cursor-wait disabled:opacity-50"
    >
      {t("advance", { stage: t(`stage.${next}`) })}
      <ArrowRight size={13} aria-hidden />
    </button>
  );

  const prevButton = (item: TailoringItem, prev: TailoringStage) => (
    <AdminTooltip content={t("backTo", { stage: t(`stage.${prev}`) })}>
      <button
        type="button"
        disabled={pendingItemId === item.id}
        onClick={() => onMoveStage(item, prev)}
        aria-label={t("backTo", { stage: t(`stage.${prev}`) })}
        className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border border-[#E4E4E7] bg-white text-[#71717A] transition-colors hover:border-[#18181B] hover:text-[#09090B] disabled:cursor-wait disabled:opacity-50"
      >
        <ChevronLeft size={13} aria-hidden />
      </button>
    </AdminTooltip>
  );

  const stopWorkButton = (item: TailoringItem) => (
    <button
      type="button"
      disabled={pendingItemId === item.id}
      onClick={() => onMoveStage(item, "WAITING_FABRIC")}
      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-wait disabled:opacity-50"
    >
      <OctagonX size={13} aria-hidden />
      {t("stopWork")}
    </button>
  );

  const daysIn = (item: TailoringItem) => Math.max(0, daysBetween(toShopDayKey(new Date(item.stageSince)), todayKey));

  return (
    <section className={cn(ADMIN_CARD_CLASS, "@container overflow-hidden")}>
      <div className="px-3 py-2 sm:px-4">
        {/* Hàng tiêu đề (chỉ khung rộng) — bấm tên công đoạn để lọc */}
        <div className={cn("hidden min-h-14 border-b border-dashed border-[#E4E4E7] text-body font-semibold text-[#3F3F46]", ROW_GRID)}>
          <span className="px-2">{t("table.order")}</span>
          <span aria-hidden />
          {TAILORING_STAGES.map((stage) => {
            const active = activeStage === stage;
            return (
              <button
                key={stage}
                type="button"
                aria-pressed={active}
                onClick={() => onStageChange(active ? null : stage)}
                className={cn(
                  "flex h-full cursor-pointer flex-col items-center justify-center gap-0.5 px-1 py-2 text-center transition-colors",
                  active ? "bg-[#F4F4F5] text-[#09090B]" : "text-[#71717A] hover:text-[#09090B]"
                )}
              >
                <span className="text-xs font-medium leading-tight">{t(`stage.${stage}`)}</span>
                <span className={cn("font-mono text-sm font-semibold tabular-nums", stageCounts[stage] === 0 ? "text-[#D4D4D8]" : "text-[#09090B]")}>
                  {stageCounts[stage]}
                </span>
              </button>
            );
          })}
          <span className="sr-only">{t("table.actions")}</span>
        </div>

        {displayedRows.length === 0 ? (
          <p className="py-16 text-center text-body text-[#71717A]">{empty}</p>
        ) : (
          <ul>
            {displayedRows.map(({ order, insight }) => {
              const cancelled = order.orderStatus === "CANCELLED" || order.orderStatus === "REFUNDED";
              const canMove = WORKSHOP_ACTIVE_STATUSES.has(order.orderStatus);
              const href = `/admin/tailoring/${order.id}`;
              return (
                <li key={order.id} className="border-b border-dashed border-[#E4E4E7] last:border-b-0">
                  {order.items.map((item, itemIndex) => {
                    const current = stageIndex(item.status);
                    const prev = current > 0 ? TAILORING_STAGES[current - 1] : null;
                    const next = nextStage(item.status);
                    const first = itemIndex === 0;
                    const rightAction =
                      next && canMove
                        ? advanceButton(item, next)
                        : cancelled && item.status !== "WAITING_FABRIC"
                          ? stopWorkButton(item)
                          : null;

                    return (
                      <div key={item.id} className={cn("py-4 @4xl:py-3", ROW_GRID, !first && "pt-0 @4xl:pt-0")}>
                        {/* Đơn + món (thông tin cơ bản rõ ràng, không cắt mất chữ) */}
                        <div className="min-w-0 px-2">
                          {first && (
                            <>
                              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                <Link href={href} className="font-mono text-sm font-semibold text-[#09090B] hover:underline">
                                  {order.orderNumber}
                                </Link>
                                <DueText insight={insight} dueDate={order.dueDate} compact className="shrink-0 text-xs font-medium" />
                              </div>
                              <p className="mt-0.5 text-sm leading-snug text-[#3F3F46]">{order.customerName}</p>
                            </>
                          )}
                          <p className={cn("text-xs leading-snug text-[#71717A]", first && "mt-0.5")}>
                            {item.productName}
                            {item.quantity > 1 && ` × ${item.quantity}`}
                          </p>
                          {first && <SignalText signals={insight.signals} compact className="mt-1" />}
                        </div>

                        {/* Đầu trái dây: nút lùi (bước 1 không có nút trái) */}
                        <div className="hidden justify-end @4xl:flex">
                          {canMove && prev && prevButton(item, prev)}
                        </div>

                        {/* 6 ô công đoạn: dây kéo thả được */}
                        <DraggableStageTrack
                          item={item}
                          current={current}
                          daysInStage={daysIn(item)}
                          canMove={canMove}
                          cancelled={cancelled}
                          isPending={pendingItemId === item.id}
                          activeStage={activeStage}
                          onMoveStage={onMoveStage}
                        />

                        {/* Đầu phải dây: Sang <bước kế> (bước cuối không có nút phải) / Dừng may */}
                        <div className="hidden justify-start pl-1 pr-1 @4xl:flex">{rightAction}</div>

                        {/* Khung hẹp: thanh tiến độ gọn + nút lùi / tiến */}
                        <div className="mt-3 px-2 @4xl:hidden">
                          <StageTrack stage={item.status} muted={cancelled} />
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              {canMove && prev && prevButton(item, prev)}
                              <p className="truncate text-xs text-[#3F3F46]">
                                {t(`stage.${item.status}`)}
                                {item.status !== "COMPLETED" && (
                                  <span className="text-[#71717A]"> · {t("table.daysIn", { days: daysIn(item) })}</span>
                                )}
                              </p>
                            </div>
                            {rightAction}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <AdminPaginationBar
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={rows.length}
        onPageChange={pagination.onPageChange}
        pageSizeOptions={pagination.pageSizeOptions}
        onPageSizeChange={pagination.onPageSizeChange}
      />
    </section>
  );
}

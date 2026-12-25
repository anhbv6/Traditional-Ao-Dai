"use client";
// Lý do "use client": quản lý trạng thái mở lịch, mốc đang chọn dở (start → hover → end) và cặp tháng đang xem.

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useAnchorPositionMethod } from "@/hooks/useAnchorPositionMethod";
import { useAdminDialogDepth } from "./AdminDialog";

type IsoDay = string;

interface CalendarView {
  year: number;
  /** 0–11 */
  month: number;
}

const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

const pad = (value: number) => String(value).padStart(2, "0");
const toIsoDay = (year: number, month: number, day: number): IsoDay => `${year}-${pad(month + 1)}-${pad(day)}`;
const todayIso = (): IsoDay => new Date().toLocaleDateString("sv-SE", { timeZone: VN_TIME_ZONE });
const viewOf = (day: IsoDay): CalendarView => ({ year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) - 1 });
const formatDay = (day: IsoDay) => (day ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : "");

const addMonths = (view: CalendarView, delta: number): CalendarView => {
  const index = view.year * 12 + view.month + delta;
  return { year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 };
};

export interface AdminDateRangePickerProps {
  /** Ngày bắt đầu (`YYYY-MM-DD`, rỗng = chưa chọn) */
  start: IsoDay;
  /** Ngày kết thúc (`YYYY-MM-DD`, rỗng = chưa chọn) */
  end: IsoDay;
  onChange: (range: { start: IsoDay; end: IsoDay }) => void;
  /** Giới hạn ngày sớm / muộn nhất được phép chọn (`YYYY-MM-DD`) */
  min?: IsoDay;
  max?: IsoDay;
  /** Cho phép chỉ chọn ngày bắt đầu mà bỏ trống ngày kết thúc (VD lịch mở bán không ấn định ngày hết mùa) */
  allowOpenEnd?: boolean;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Bộ chọn khoảng ngày (Range Date) mở 2 lịch tháng nối tiếp nhau cho admin:
 * bấm 2 mốc liên tiếp để chọn `từ ngày → đến ngày`, hỗ trợ giới hạn trong `[min, max]` và nút xóa nhanh.
 */
export function AdminDateRangePicker({
  start,
  end,
  onChange,
  min,
  max,
  allowOpenEnd = false,
  placeholder = "dd/mm/yyyy → dd/mm/yyyy",
  invalid,
  disabled,
  className,
}: AdminDateRangePickerProps) {
  const t = useTranslations("AdminPage.datePicker");
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState<IsoDay | null>(null);
  const [hovered, setHovered] = useState<IsoDay | null>(null);
  const [leftView, setLeftView] = useState<CalendarView>(() => viewOf(start || min || todayIso()));
  const { positionMethod, captureAnchor } = useAnchorPositionMethod();
  const dialogDepth = useAdminDialogDepth();
  const positionerZIndex = dialogDepth > 0 ? 50 + (dialogDepth - 1) * 10 + 5 : 40;

  const outOfRange = (day: IsoDay) => (!!min && day < min) || (!!max && day > max);

  const handleOpenChange = (next: boolean, details: { event: Event }) => {
    if (next) {
      captureAnchor(details.event);
      setDraftStart(null);
      setHovered(null);
      setLeftView(viewOf(start || min || todayIso()));
    } else {
      // Nếu người dùng mới bấm 1 mốc rồi đóng lịch: giữ mở đầu nếu `allowOpenEnd`, ngược lại chọn 1 ngày đơn
      if (draftStart) {
        onChange({ start: draftStart, end: allowOpenEnd ? "" : draftStart });
        setDraftStart(null);
      }
      setHovered(null);
    }
    setOpen(next);
  };

  const handleDayClick = (day: IsoDay) => {
    if (outOfRange(day)) return;
    if (!draftStart) {
      setDraftStart(day);
      return;
    }
    if (day < draftStart) {
      setDraftStart(day);
      return;
    }
    onChange({ start: draftStart, end: day });
    setDraftStart(null);
    setHovered(null);
    setOpen(false);
  };

  const today = todayIso();
  const weekdays = t("weekdays").split(",");
  const rightView = addMonths(leftView, 1);

  const activeStart = draftStart ?? start;
  const activeEnd = draftStart ? (hovered && hovered >= draftStart ? hovered : draftStart) : end;
  const hasValue = Boolean(start || end);
  const displayText =
    start && end
      ? `${formatDay(start)} → ${formatDay(end)}`
      : start
        ? `${formatDay(start)} → …`
        : end
          ? `… → ${formatDay(end)}`
          : "";

  const renderMonth = (view: CalendarView, side: "left" | "right") => {
    const firstWeekday = (new Date(Date.UTC(view.year, view.month, 1)).getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();

    return (
      <div className="min-w-0">
        <div className="mb-2 flex items-center justify-between gap-1">
          {side === "left" ? (
            <button
              type="button"
              aria-label={t("previous")}
              onClick={() => setLeftView((v) => addMonths(v, -1))}
              className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
            >
              <ChevronLeft size={15} aria-hidden />
            </button>
          ) : (
            <span className="size-7 shrink-0" aria-hidden />
          )}

          <span className="truncate text-sm font-semibold text-[#09090B]">
            {t("monthTitle", { month: view.month + 1, year: view.year })}
          </span>

          {side === "right" ? (
            <button
              type="button"
              aria-label={t("next")}
              onClick={() => setLeftView((v) => addMonths(v, 1))}
              className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
            >
              <ChevronRight size={15} aria-hidden />
            </button>
          ) : (
            <span className="size-7 shrink-0" aria-hidden />
          )}
        </div>

        <div className="grid grid-cols-7 pb-1 text-center text-xs font-medium text-[#71717A]">
          {weekdays.map((weekday) => (
            <span key={weekday} className="py-1">
              {weekday}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-0.5">
          {Array.from({ length: firstWeekday }, (_, i) => (
            <span key={`blank-${i}`} aria-hidden />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = toIsoDay(view.year, view.month, i + 1);
            const blocked = outOfRange(day);
            const isStart = Boolean(activeStart && day === activeStart);
            const isEnd = Boolean(activeEnd && day === activeEnd);
            const isEdge = isStart || isEnd;
            const inBetween = Boolean(activeStart && activeEnd && day > activeStart && day < activeEnd);
            const isToday = day === today;

            return (
              <button
                key={day}
                type="button"
                disabled={blocked}
                aria-pressed={isEdge}
                aria-current={isToday ? "date" : undefined}
                onMouseEnter={() => draftStart && !blocked && setHovered(day)}
                onClick={() => handleDayClick(day)}
                className={cn(
                  "grid h-8 w-full cursor-pointer place-items-center text-xs tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#18181B]/20 disabled:cursor-not-allowed sm:text-sm",
                  isEdge
                    ? "rounded-lg bg-[#18181B] font-semibold text-white"
                    : inBetween
                      ? "bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7]"
                      : cn(
                          "rounded-lg hover:bg-[#F4F4F5] disabled:hover:bg-transparent",
                          isToday && "border border-[#18181B] font-semibold",
                          blocked ? "text-[#A1A1AA]" : "text-[#09090B]"
                        )
                )}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    /* Khung bọc ngoài Popover.Root để các thẻ focus-guard Base UI chèn khi mở lịch không đẩy layout `space-y` của AdminField */
    <div className={cn("relative flex h-9 w-full min-w-0 items-center", className)}>
      <Popover.Root open={open} onOpenChange={handleOpenChange}>
        <span className="flex h-full w-full shrink-0">
          <Popover.Trigger
            disabled={disabled}
            aria-invalid={invalid}
            className={cn(
              "flex h-full w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-white px-3 text-left text-sm tabular-nums outline-none transition-colors hover:border-[#D4D4D8] focus-visible:border-[#18181B] disabled:cursor-not-allowed disabled:bg-[#FAFAFA] data-popup-open:border-[#18181B]",
              hasValue ? "pr-14 text-[#09090B]" : "pr-9 text-xs text-[#A1A1AA]",
              invalid && "border-rose-400"
            )}
          >
            <span className="truncate">{displayText || placeholder}</span>
            <CalendarDays size={16} aria-hidden className="pointer-events-none absolute right-3 shrink-0 text-[#52525B]" />
          </Popover.Trigger>
        </span>

        {hasValue && !disabled && (
          <button
            type="button"
            aria-label={t("clear")}
            onClick={(event) => {
              event.stopPropagation();
              setDraftStart(null);
              onChange({ start: "", end: "" });
            }}
            className="absolute right-8 grid size-6 cursor-pointer place-items-center rounded-md text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            <X size={13} aria-hidden />
          </button>
        )}

        <Popover.Portal>
          <Popover.Positioner
            positionMethod={positionMethod}
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={12}
            style={{ zIndex: positionerZIndex }}
            className="outline-none"
          >
            {/* Gióng đều theo bề rộng input (`--anchor-width`), giới hạn trong [460px, 620px] trên desktop để input lớn không bị giãn thô và input nhỏ không bị bóp nát */}
            <Popover.Popup className="admin-shell admin-floating w-[min(calc(100vw-24px),max(var(--anchor-width),280px))] sm:w-[clamp(460px,var(--anchor-width),620px)] max-w-[calc(100vw-24px)] origin-[var(--transform-origin)] rounded-xl border border-[#E4E4E7] bg-white p-3 outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-dashed sm:divide-[#E4E4E7]">
                <div className="min-w-0 sm:pr-3">{renderMonth(leftView, "left")}</div>
                <div className="min-w-0 sm:pl-3">{renderMonth(rightView, "right")}</div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#E4E4E7] pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftStart(null);
                    onChange({ start: "", end: "" });
                    setOpen(false);
                  }}
                  className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
                >
                  {t("clear")}
                </button>
                {allowOpenEnd && draftStart ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ start: draftStart, end: "" });
                      setDraftStart(null);
                      setHovered(null);
                      setOpen(false);
                    }}
                    className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#F4F4F5]"
                  >
                    {formatDay(draftStart)} → …
                  </button>
                ) : min && max ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftStart(null);
                      onChange({ start: min, end: max });
                      setOpen(false);
                    }}
                    className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#F4F4F5]"
                  >
                    {formatDay(min)} → {formatDay(max)}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={outOfRange(today)}
                    onClick={() => {
                      setLeftView(viewOf(today));
                    }}
                    className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#F4F4F5] disabled:cursor-not-allowed disabled:text-[#A1A1AA] disabled:hover:bg-transparent"
                  >
                    {t("today")}
                  </button>
                )}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

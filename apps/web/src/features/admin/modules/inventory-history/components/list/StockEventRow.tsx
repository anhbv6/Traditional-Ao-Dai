"use client";

import { useState } from "react";
import { Shirt } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { type StockEvent, type StockEventDirection, type StockUnit } from "../../types/inventoryHistory.types";
import { SHOP_TIME_ZONE, STOCK_EVENT_DIRECTION, STOCK_EVENT_ICONS } from "../../utils/stockEventMeta";

/** Số dòng SKU hiện sẵn — nhiều hơn thì gập lại */
const VISIBLE_LINES = 3;

/** Vân dệt mờ fallback cho ô vải khi cây vải chưa có ảnh */
const WEAVE_OVERLAY =
  "repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0 1px, transparent 1px 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.07) 0 1px, transparent 1px 4px)";

const NODE_STYLE: Record<StockEventDirection, string> = {
  IN: "border-emerald-200 bg-emerald-50 text-emerald-700",
  OUT: "border-[#E4E4E7] bg-white text-[#3F3F46]",
  LOSS: "border-rose-200 bg-rose-50 text-rose-600",
  COUNT: "border-amber-200 bg-amber-50 text-amber-700",
};

/** "+3" / "−2,2" / "±0" — dấu trừ thật (U+2212) để thẳng cột số */
export function useSignedNumber() {
  const format = useFormatter();
  return (value: number) =>
    `${value > 0 ? "+" : value < 0 ? "−" : "±"}${format.number(Math.abs(value), { maximumFractionDigits: 2 })}`;
}

export function useUnitLabel() {
  const t = useTranslations("AdminPage.inventoryHistory");
  return (unit: StockUnit) => t(`unit.${unit}`);
}

export function deltaColorClass(value: number) {
  if (value > 0) return "text-emerald-700";
  if (value < 0) return "text-rose-600";
  return "text-[#71717A]";
}

/**
 * Một mốc sự kiện trên trục timeline theo ngày:
 * - Cột trái (từ sm): giờ thực hiện + nút tròn icon trên đường trục dọc nét đứt
 * - Nội dung: ảnh vải / ảnh sản phẩm, tên, loại biến động · mã, thay đổi trước → sau (không lặp lại thông tin),
 *   người thực hiện · mã đơn và ghi chú.
 */
export function StockEventRow({ event }: { event: StockEvent }) {
  const t = useTranslations("AdminPage.inventoryHistory");
  const format = useFormatter();
  const signed = useSignedNumber();
  const unitLabel = useUnitLabel();
  const [expanded, setExpanded] = useState(false);
  const Icon = STOCK_EVENT_ICONS[event.kind];
  const direction = STOCK_EVENT_DIRECTION[event.kind];
  const lines = expanded ? event.lines : event.lines.slice(0, VISIBLE_LINES);
  const hidden = event.lines.length - lines.length;
  const fmt = (value: number) => format.number(value, { maximumFractionDigits: 2 });
  const timeLabel = format.dateTime(new Date(event.createdAt), {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: SHOP_TIME_ZONE,
  });

  // Cây vải đã hiện mã bên phải tên loại → bên dưới chỉ hiện thay đổi số mét (không lặp mã)
  const isSingleFabricChange = event.subject === "FABRIC" && event.lines.length === 1;

  return (
    <li className="relative">
      {/* Giờ ở lề trái trục timeline (desktop/tablet) */}
      <time
        dateTime={event.createdAt}
        className="hidden font-mono text-xs tabular-nums text-[#71717A] sm:absolute sm:-left-[96px] sm:top-0.5 sm:block sm:w-12 sm:text-right"
      >
        {timeLabel}
      </time>

      {/* Mốc tròn trên trục timeline */}
      <span
        aria-hidden
        className={cn(
          "absolute -left-[36px] top-0 grid size-6 place-items-center rounded-full border ring-4 ring-white",
          NODE_STYLE[direction]
        )}
      >
        <Icon size={12} />
      </span>

      <div className="min-w-0">
        <div className="flex items-start gap-3">
          {/* Ảnh vải (hoặc swatch fallback) / ảnh sản phẩm */}
          <div className="shrink-0">
            {event.subject === "FABRIC" ? (
              event.image ? (
                <span className="block size-10 overflow-hidden rounded-lg border border-black/10 bg-[#F4F4F5]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh vải do admin tải lên (URL tùy ý), không qua next/image */}
                  <img src={event.image} alt="" className="size-full object-cover" />
                </span>
              ) : (
                <span
                  aria-hidden
                  className="block size-10 rounded-lg border border-black/10"
                  style={{ backgroundColor: event.hex ?? "#F4F4F5", backgroundImage: WEAVE_OVERLAY }}
                />
              )
            ) : (
              <span className="grid aspect-[3/4] w-10 place-items-center overflow-hidden rounded-lg bg-[#F4F4F5] ring-1 ring-[#E4E4E7]/70">
                {event.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- ảnh sản phẩm do admin nhập (URL tùy ý), không qua next/image
                  <img src={event.image} alt="" className="size-full object-contain" />
                ) : (
                  <Shirt size={16} className="text-[#A1A1AA]" aria-hidden />
                )}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            {/* Hàng đầu: Tên + loại · mã (trái) và tổng biến động (phải) */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#09090B]">
                  {event.href ? (
                    <Link href={event.href} className="hover:underline">
                      {event.title}
                    </Link>
                  ) : (
                    event.title
                  )}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#71717A]">
                  <span>{t(`kind.${event.kind}`)}</span>
                  {event.code && (
                    <>
                      <span aria-hidden>·</span>
                      <span className="font-mono text-2xs">{event.code}</span>
                    </>
                  )}
                  <time dateTime={event.createdAt} className="font-mono text-2xs tabular-nums sm:hidden">
                    · {timeLabel}
                  </time>
                </p>
              </div>

              <p className="shrink-0 whitespace-nowrap text-right">
                <span className={cn("font-mono text-sm font-semibold tabular-nums", deltaColorClass(event.delta))}>
                  {signed(event.delta)}
                </span>
                <span className="ml-1 text-xs text-[#71717A]">{unitLabel(event.unit)}</span>
              </p>
            </div>

            {/* Chỉ hiện phần thay đổi (không nền hộp, không lặp lại thông tin đã có ở trên) */}
            {isSingleFabricChange ? (
              event.lines[0].from !== null &&
              event.lines[0].to !== null && (
                <p className="mt-1.5 font-mono text-xs tabular-nums text-[#71717A]">
                  {fmt(event.lines[0].from)} →{" "}
                  <span className="font-medium text-[#09090B]">
                    {fmt(event.lines[0].to)} {unitLabel(event.unit)}
                  </span>
                </p>
              )
            ) : (
              <div className="mt-1.5">
                <ul className="inline-grid max-w-full grid-cols-[minmax(0,auto)_auto] items-baseline gap-x-5 gap-y-1 text-xs">
                  {lines.map((line, index) => (
                    <li key={`${line.code}-${index}`} className="contents">
                      <span className="flex min-w-0 items-center gap-1.5 text-[#3F3F46]">
                        {line.hex && event.subject === "SKU" && (
                          <span
                            aria-hidden
                            className="size-2.5 shrink-0 rounded-full border border-black/10"
                            style={{ backgroundColor: line.hex }}
                          />
                        )}
                        <span className="truncate">{line.detail || line.code}</span>
                      </span>
                      <span className="whitespace-nowrap text-right font-mono tabular-nums text-[#71717A]">
                        {line.from !== null && line.to !== null ? (
                          <>
                            {fmt(line.from)} → <span className="font-medium text-[#09090B]">{fmt(line.to)}</span>
                          </>
                        ) : (
                          <span className={cn("font-medium", deltaColorClass(line.delta))}>{signed(line.delta)}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                {event.lines.length > VISIBLE_LINES && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpanded((value) => !value)}
                      className="mt-1 cursor-pointer text-xs text-[#71717A] underline-offset-2 hover:text-[#09090B] hover:underline"
                    >
                      {expanded ? t("collapse") : t("moreLines", { count: hidden })}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Người thực hiện · mã đơn + ghi chú */}
            <div className="mt-1.5 space-y-1">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#71717A]">
                <span className="font-medium text-[#52525B]">
                  {event.actorName
                    ? event.actorIsCustomer
                      ? t("actor.customer", { name: event.actorName })
                      : event.actorName
                    : t("actor.unknown")}
                </span>
                {event.orderCode && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="font-mono text-2xs text-[#3F3F46]">{event.orderCode}</span>
                  </>
                )}
                {event.orderCancelled && (
                  <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-2xs font-medium text-amber-700">
                    {t("orderCancelled")}
                  </span>
                )}
              </p>
              {event.note && (
                <p className="border-l-2 border-[#E4E4E7] pl-2.5 text-xs text-[#52525B]">{event.note}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

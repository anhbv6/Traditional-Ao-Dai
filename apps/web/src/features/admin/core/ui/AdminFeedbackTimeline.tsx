"use client";

import { useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { AdminPaginationBar } from "./AdminDataTable";
import { ADMIN_CARD_CLASS } from "./AdminPage";
import { cn } from "@/lib/utils";

const TIME_ZONE = "Asia/Ho_Chi_Minh";
const PAGE_SIZE = 10;

export interface AdminFeedbackTimelineEntry {
  id: string;
  createdAt: string;
  author: string;
  subject?: string;
  content: string;
  isReply?: boolean;
  onOpen: () => void;
}

/** Dòng thời gian phản hồi theo ngày của tiệm. */
export function AdminFeedbackTimeline({ entries }: { entries: AdminFeedbackTimelineEntry[] }) {
  const t = useTranslations("AdminPage.feedbackTimeline");
  const format = useFormatter();
  const [page, setPage] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);
  const visible = entries
    .map((entry) => ({ ...entry, timestamp: Date.parse(entry.createdAt) }))
    .sort((first, second) => second.timestamp - first.timestamp);
  const safePage = Math.min(page, Math.max(1, Math.ceil(visible.length / PAGE_SIZE)));
  const offset = (safePage - 1) * PAGE_SIZE;
  const days = new Map<string, typeof visible>();

  for (const entry of visible.slice(offset, offset + PAGE_SIZE)) {
    const day = format.dateTime(new Date(entry.timestamp), {
      dateStyle: "medium",
      timeZone: TIME_ZONE,
    });
    const group = days.get(day);
    if (group) group.push(entry);
    else days.set(day, [entry]);
  }

  const renderEntry = (entry: (typeof visible)[number]) => (
    <li key={entry.id}>
      <button
        type="button"
        onClick={entry.onOpen}
        className="block w-full min-w-0 cursor-pointer rounded-md px-2 py-2 text-left hover:bg-[#F4F4F5] focus-visible:outline-2"
      >
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
          <time dateTime={entry.createdAt} className="text-[#71717A] tabular-nums">
            {format.dateTime(new Date(entry.timestamp), { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE })}
          </time>
          <span className="font-semibold text-[#27272A]">{entry.author}</span>
        </span>
        {entry.subject && <span className="mt-1 block truncate text-xs text-[#71717A]">{entry.subject}</span>}
        {entry.content && (
          <span className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-[#3F3F46]">
            {entry.isReply && <span className="font-medium">{t("reply")} </span>}
            {entry.content}
          </span>
        )}
      </button>
    </li>
  );

  return (
    <aside className={cn(ADMIN_CARD_CLASS, "min-w-0")} aria-label={t("title")}>
      <h2 className="border-b border-[#E4E4E7] px-4 py-3 text-sm font-semibold text-[#18181B]">
        {t("title")}
      </h2>
      {days.size === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-[#71717A]">{t("empty")}</p>
      ) : (
        <div ref={listRef} className="max-h-[38rem] space-y-5 overflow-y-auto px-5 py-4 [scrollbar-width:thin]">
          {Array.from(days).map(([day, items]) => (
            <section key={day}>
              <h3 className="mb-3 text-sm font-semibold text-[#3F3F46]">{day}</h3>
              <ol className="space-y-2 border-l border-[#E4E4E7] pl-4">
                {items.map(renderEntry)}
              </ol>
            </section>
          ))}
        </div>
      )}
      <AdminPaginationBar
        page={safePage}
        pageSize={PAGE_SIZE}
        totalItems={visible.length}
        onPageChange={(nextPage) => {
          setPage(nextPage);
          listRef.current?.scrollTo({ top: 0 });
        }}
      />
    </aside>
  );
}

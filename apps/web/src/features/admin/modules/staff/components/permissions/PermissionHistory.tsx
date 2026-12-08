"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminPaginationBar, AdminSearchInput } from "@/features/admin/core/ui";
import { type PermissionChangeLog } from "../../types/staff.types";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

const HISTORY_FILTERS = ["ALL", "STAFF_UPDATED", "STAFF_CREATED", "TEMPLATE"] as const;
type HistoryFilter = (typeof HISTORY_FILTERS)[number];

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: SHOP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dayKeyOf = (iso: string) => dayKeyFormatter.format(new Date(iso));

function matchesKindFilter(log: PermissionChangeLog, filter: HistoryFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "STAFF_UPDATED") return log.kind === "UPDATED";
  if (filter === "STAFF_CREATED") return log.kind === "CREATED";
  return log.kind === "TEMPLATE_CREATED" || log.kind === "TEMPLATE_UPDATED" || log.kind === "TEMPLATE_DELETED";
}

function dotClassOf(kind: PermissionChangeLog["kind"], isLatest: boolean): string {
  if (kind === "CREATED" || kind === "TEMPLATE_CREATED") return "bg-emerald-500";
  if (kind === "TEMPLATE_DELETED") return "bg-rose-500";
  return isLatest ? "bg-[#18181B]" : "bg-[#A1A1AA]";
}

interface PermissionHistoryProps {
  history: PermissionChangeLog[];
  /** Thời điểm hiện tại từ server (ISO) để gắn nhãn Hôm nay / Hôm qua đồng bộ SSR */
  now: string;
  className?: string;
}

/**
 * Lịch sử phân quyền bố cục 2 cột:
 * - Cột trái (rộng hơn): timeline tối giản gom theo ngày.
 * - Cột phải (hỗ trợ): tìm kiếm, lọc nhanh theo loại thao tác, tóm tắt biến động quyền, người thao tác và chú thích màu.
 */
export function PermissionHistory({ history, now, className }: PermissionHistoryProps) {
  const t = useTranslations("AdminPage.rolePermissions");
  const tStaff = useTranslations("AdminPage.staff");
  const format = useFormatter();
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<HistoryFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const keyword = search.trim().toLowerCase();
  const keywordMatched = history.filter((log) => {
    if (!keyword) return true;
    const permissionLabels = [...log.added, ...log.removed].flatMap((permission) => [
      tStaff(`permissions.${permission}`),
      tStaff(`permissionShort.${permission}`),
    ]);
    return [log.actorName ?? "", log.targetName ?? "", ...permissionLabels]
      .join(" ")
      .toLowerCase()
      .includes(keyword);
  });

  const filtered = keywordMatched.filter((log) => matchesKindFilter(log, kindFilter));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const shown = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const todayKey = dayKeyOf(now);
  const yesterdayKey = dayKeyOf(new Date(new Date(now).getTime() - 86_400_000).toISOString());

  // Gom các mục trên trang hiện tại theo ngày (giữ nguyên thứ tự mới nhất → cũ nhất)
  const groups: { key: string; sampleIso: string; items: PermissionChangeLog[] }[] = [];
  for (const log of shown) {
    const key = dayKeyOf(log.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(log);
    else groups.push({ key, sampleIso: log.createdAt, items: [log] });
  }

  // Số liệu tóm tắt cho cột hỗ trợ bên phải
  const countByFilter = (filter: HistoryFilter) =>
    keywordMatched.filter((log) => matchesKindFilter(log, filter)).length;
  const totalGranted = filtered.reduce((sum, log) => sum + log.added.length, 0);
  const totalRevoked = filtered.reduce((sum, log) => sum + log.removed.length, 0);
  const actorCounts = new Map<string, number>();
  for (const log of filtered) {
    const label = log.actorName ?? t("history.unknown");
    actorCounts.set(label, (actorCounts.get(label) ?? 0) + 1);
  }
  const topActors = [...actorCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

  const isFiltered = keyword.length > 0 || kindFilter !== "ALL";

  return (
    <div className={cn("grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px]", className)}>
      {/* Cột trái: Timeline lịch sử */}
      <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden")}>
        {filtered.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-[#71717A] sm:px-5">
            {t(isFiltered ? "history.noResults" : "history.empty")}
          </p>
        ) : (
          <>
            <div className="divide-y divide-dashed divide-[#E4E4E7]">
              {groups.map((group, groupIndex) => {
                const dateText = format.dateTime(new Date(group.sampleIso), {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  timeZone: SHOP_TIME_ZONE,
                });
                const relativeLabel =
                  group.key === todayKey
                    ? t("history.today")
                    : group.key === yesterdayKey
                      ? t("history.yesterday")
                      : null;

                return (
                  <div key={group.key} className="px-4 py-4 sm:px-6">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#09090B]">
                        {relativeLabel ?? dateText}
                      </span>
                      {relativeLabel && (
                        <span className="font-mono text-2xs tabular-nums text-[#A1A1AA]">{dateText}</span>
                      )}
                    </div>

                    <ol>
                      {group.items.map((log, itemIndex) => {
                        const isLastInGroup = itemIndex === group.items.length - 1;
                        const isLatest = safePage === 1 && groupIndex === 0 && itemIndex === 0;
                        const time = format.dateTime(new Date(log.createdAt), {
                          hour: "2-digit",
                          minute: "2-digit",
                          hourCycle: "h23",
                          timeZone: SHOP_TIME_ZONE,
                        });
                        const messageKey =
                          log.kind === "CREATED"
                            ? "history.created"
                            : log.kind === "TEMPLATE_CREATED"
                              ? "history.templateCreated"
                              : log.kind === "TEMPLATE_UPDATED"
                                ? "history.templateUpdated"
                                : log.kind === "TEMPLATE_DELETED"
                                  ? "history.templateDeleted"
                                  : "history.updated";
                        const hasDiff = log.added.length + log.removed.length > 0;
                        const showNoChange =
                          !hasDiff && (log.kind === "UPDATED" || log.kind === "TEMPLATE_UPDATED");

                        return (
                          <li key={log.id} className="flex gap-3">
                            <time
                              dateTime={log.createdAt}
                              className="w-11 shrink-0 pt-0.5 text-right font-mono text-xs tabular-nums text-[#71717A]"
                            >
                              {time}
                            </time>

                            <div className="relative flex w-4 shrink-0 justify-center" aria-hidden>
                              {!isLastInGroup && (
                                <span className="absolute -bottom-1 top-3.5 w-px bg-[#E4E4E7]" />
                              )}
                              <span
                                className={cn(
                                  "relative mt-1.5 size-2 rounded-full ring-2 ring-white",
                                  dotClassOf(log.kind, isLatest)
                                )}
                              />
                            </div>

                            <div className={cn("min-w-0 flex-1", isLastInGroup ? "pb-0" : "pb-4")}>
                              <p className="text-sm leading-5 text-[#52525B]">
                                {t.rich(messageKey, {
                                  actor: log.actorName ?? t("history.unknown"),
                                  target: log.targetName ?? t("history.unknown"),
                                  actorTag: (chunks) => (
                                    <span className="font-medium text-[#09090B]">{chunks}</span>
                                  ),
                                  who: (chunks) =>
                                    log.targetId ? (
                                      <Link
                                        href={`/admin/staff/${log.targetId}`}
                                        className="font-medium text-[#09090B] hover:underline"
                                      >
                                        {chunks}
                                      </Link>
                                    ) : (
                                      <span className="font-medium text-[#09090B]">{chunks}</span>
                                    ),
                                })}
                              </p>

                              {hasDiff ? (
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {log.added.map((permission) => (
                                    <span
                                      key={`+${permission}`}
                                      className="inline-flex items-center rounded-md border border-emerald-200/80 bg-emerald-50/70 px-1.5 py-0.5 text-2xs font-medium text-emerald-700"
                                    >
                                      + {tStaff(`permissionShort.${permission}`)}
                                    </span>
                                  ))}
                                  {log.removed.map((permission) => (
                                    <span
                                      key={`-${permission}`}
                                      className="inline-flex items-center rounded-md border border-rose-200/80 bg-rose-50/70 px-1.5 py-0.5 text-2xs font-medium text-rose-700"
                                    >
                                      − {tStaff(`permissionShort.${permission}`)}
                                    </span>
                                  ))}
                                </div>
                              ) : showNoChange ? (
                                <p className="mt-1 text-xs text-[#A1A1AA]">{t("history.noChange")}</p>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                );
              })}
            </div>

            {filtered.length > 10 && (
              <AdminPaginationBar
                page={safePage}
                pageSize={pageSize}
                totalItems={filtered.length}
                onPageChange={setPage}
                pageSizeOptions={[10, 20]}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            )}
          </>
        )}
      </section>

      {/* Cột phải: Tìm kiếm, bộ lọc nhanh, tóm tắt biến động và chú thích */}
      <aside className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7] lg:sticky lg:top-6")}>
        <div className="p-4">
          <h3 className="text-xs font-semibold text-[#71717A]">{t("matrixPanel.searchTitle")}</h3>
          <AdminSearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder={t("history.searchPlaceholder")}
            className="mt-2.5"
          />
        </div>

        <div className="p-4">
          <h3 className="text-xs font-semibold text-[#71717A]">{t("history.panel.filterTitle")}</h3>
          <ul className="mt-2.5 space-y-1">
            {HISTORY_FILTERS.map((filter) => {
              const active = kindFilter === filter;
              const count = countByFilter(filter);
              return (
                <li key={filter}>
                  <button
                    type="button"
                    onClick={() => {
                      setKindFilter(filter);
                      setPage(1);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                      active
                        ? "bg-[#F4F4F5] font-medium text-[#09090B]"
                        : "text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                    )}
                  >
                    <span className="truncate">{t(`history.panel.filter.${filter}`)}</span>
                    <span className="font-mono text-xs tabular-nums text-[#71717A]">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="p-4">
          <h3 className="text-xs font-semibold text-[#71717A]">{t("history.panel.summaryTitle")}</h3>
          <dl className="mt-2.5 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#52525B]">{t("history.panel.granted")}</dt>
              <dd className="font-mono text-xs font-medium tabular-nums text-emerald-700">+{totalGranted}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#52525B]">{t("history.panel.revoked")}</dt>
              <dd className="font-mono text-xs font-medium tabular-nums text-rose-700">−{totalRevoked}</dd>
            </div>
          </dl>

          {topActors.length > 0 && (
            <div className="mt-4 border-t border-dashed border-[#E4E4E7] pt-3">
              <h4 className="text-xs font-semibold text-[#71717A]">{t("history.panel.actorsTitle")}</h4>
              <ul className="mt-2 space-y-1.5 text-xs">
                {topActors.map(([actor, count]) => (
                  <li key={actor} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-[#09090B]">{actor}</span>
                    <span className="shrink-0 font-mono tabular-nums text-[#71717A]">
                      {t("history.panel.actorCount", { count })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="p-4">
          <h3 className="text-xs font-semibold text-[#71717A]">{t("history.panel.legendTitle")}</h3>
          <ul className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#52525B]">
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" aria-hidden />
              {t("history.panel.legendCreated")}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#18181B]" aria-hidden />
              {t("history.panel.legendUpdated")}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-rose-500" aria-hidden />
              {t("history.panel.legendDeleted")}
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

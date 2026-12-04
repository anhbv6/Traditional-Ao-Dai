"use client";

import { useState } from "react";
import { History, ShieldAlert, ShieldCheck, ShieldPlus, UserPlus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminPaginationBar } from "@/features/admin/core/ui";
import { type PermissionChangeLog } from "../../types/staff.types";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

function timelineNode(log: PermissionChangeLog) {
  if (log.kind === "CREATED") {
    return {
      icon: UserPlus,
      cls: "border-[#E4E4E7] bg-[#F4F4F5] text-[#09090B]",
    };
  }
  if (log.added.length > 0 && log.removed.length === 0) {
    return {
      icon: ShieldPlus,
      cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }
  if (log.removed.length > 0 && log.added.length === 0) {
    return {
      icon: ShieldAlert,
      cls: "border-rose-200 bg-rose-50 text-rose-600",
    };
  }
  return {
    icon: ShieldCheck,
    cls: "border-[#E4E4E7] bg-white text-[#3F3F46]",
  };
}

/** Lịch sử cấp / đổi quyền dạng timeline dọc (mốc thời gian + trục dọc nét đứt + thay đổi +/−) */
export function PermissionHistory({ history, className }: { history: PermissionChangeLog[]; className?: string }) {
  const t = useTranslations("AdminPage.rolePermissions");
  const tStaff = useTranslations("AdminPage.staff");
  const format = useFormatter();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalPages = Math.max(1, Math.ceil(history.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const shown = history.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <section className={cn(ADMIN_CARD_CLASS, "overflow-hidden", className)}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <History size={16} className="text-[#71717A]" aria-hidden />
          <h2 className="text-base font-semibold text-[#09090B]">{t("history.title")}</h2>
        </div>
      </header>

      {history.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-[#71717A] sm:px-5">{t("history.empty")}</p>
      ) : (
        <>
          <div className="px-5 py-6 sm:px-7">
            <ol className="relative ml-4 space-y-4 border-l-2 border-[#E4E4E7] pl-7 sm:ml-28">
              {shown.map((log) => {
                const node = timelineNode(log);
                const Icon = node.icon;
                const shortTime = format.dateTime(new Date(log.createdAt), {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                  timeZone: SHOP_TIME_ZONE,
                });
                const fullTime = format.dateTime(new Date(log.createdAt), {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                  timeZone: SHOP_TIME_ZONE,
                });

                return (
                  <li key={log.id} className="relative">
                    <time
                      dateTime={log.createdAt}
                      title={fullTime}
                      className="hidden font-mono text-xs tabular-nums text-[#71717A] sm:absolute sm:-left-36 sm:top-4 sm:block sm:w-24 sm:text-right"
                    >
                      {shortTime}
                    </time>

                    <span
                      aria-hidden
                      className={cn(
                        "absolute -left-[45px] top-3 grid size-8 place-items-center rounded-full border ring-4 ring-white",
                        node.cls
                      )}
                    >
                      <Icon size={15} />
                    </span>

                    <div className="min-w-0 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3 text-sm">
                      <p className="text-[#3F3F46]">
                        {t.rich(log.kind === "CREATED" ? "history.created" : log.kind === "TEMPLATE_CREATED" ? "history.templateCreated" : log.kind === "TEMPLATE_UPDATED" ? "history.templateUpdated" : log.kind === "TEMPLATE_DELETED" ? "history.templateDeleted" : "history.updated", {
                          actor: log.actorName ?? t("history.unknown"),
                          target: log.targetName ?? t("history.unknown"),
                          who: (chunks) =>
                            log.targetId ? (
                              <Link href={`/admin/staff/${log.targetId}`} className="font-medium text-[#09090B] hover:underline">
                                {chunks}
                              </Link>
                            ) : (
                              <span className="font-medium text-[#09090B]">{chunks}</span>
                            ),
                        })}
                      </p>
                      <time dateTime={log.createdAt} className="mt-0.5 block font-mono text-2xs tabular-nums text-[#A1A1AA] sm:hidden">
                        {fullTime}
                      </time>

                      {log.added.length + log.removed.length > 0 ? (
                        <p className="mt-1.5 flex flex-wrap gap-1.5">
                          {log.added.map((permission) => (
                            <span
                              key={`+${permission}`}
                              className="rounded-md bg-emerald-50 px-2 py-0.5 text-2xs font-medium text-emerald-700"
                            >
                              + {tStaff(`permissionShort.${permission}`)}
                            </span>
                          ))}
                          {log.removed.map((permission) => (
                            <span
                              key={`-${permission}`}
                              className="rounded-md bg-rose-50 px-2 py-0.5 text-2xs font-medium text-rose-700"
                            >
                              − {tStaff(`permissionShort.${permission}`)}
                            </span>
                          ))}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-[#A1A1AA]">{t("history.noChange")}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {history.length > 10 && (
            <AdminPaginationBar
              page={safePage}
              pageSize={pageSize}
              totalItems={history.length}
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
  );
}

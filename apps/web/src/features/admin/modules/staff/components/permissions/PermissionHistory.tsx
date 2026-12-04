"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, AdminPaginationBar } from "@/features/admin/core/ui";
import { type PermissionChangeLog } from "../../types/staff.types";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

/**
 * Lịch sử cấp / đổi quyền dạng timeline nối: cột ngày giờ bên trái, một đường kẻ mảnh nối các chấm nhỏ,
 * nội dung + quyền thêm (+) / bớt (−) bên phải. Chấm đậm là thay đổi mới nhất.
 */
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
      {history.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-[#71717A] sm:px-5">{t("history.empty")}</p>
      ) : (
        <>
          <ol className="px-4 py-5 sm:px-6">
            {shown.map((log, index) => {
              const isLast = index === shown.length - 1;
              const isLatest = safePage === 1 && index === 0;
              const date = format.dateTime(new Date(log.createdAt), {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                timeZone: SHOP_TIME_ZONE,
              });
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

              return (
                <li key={log.id} className="flex gap-3 sm:gap-4">
                  <time
                    dateTime={log.createdAt}
                    className="w-16 shrink-0 pt-px text-right sm:w-24"
                  >
                    <span className="block font-mono text-xs font-medium tabular-nums text-[#09090B]">{time}</span>
                    <span className="block font-mono text-2xs tabular-nums text-[#A1A1AA]">{date}</span>
                  </time>

                  {/* Đường nối: chấm cố định ở đầu dòng, đường kẻ kéo xuống hết chiều cao đến dòng kế tiếp */}
                  <div className="relative flex w-3 shrink-0 justify-center" aria-hidden>
                    {!isLast && <span className="absolute bottom-[-4px] top-3 w-px bg-[#E4E4E7]" />}
                    <span
                      className={cn(
                        "relative mt-1 size-2.5 rounded-full border-2 bg-white",
                        isLatest ? "border-[#18181B] bg-[#18181B]" : "border-[#D4D4D8]"
                      )}
                    />
                  </div>

                  <div className={cn("min-w-0 flex-1 text-sm", isLast ? "pb-0" : "pb-6")}>
                    <p className="leading-5 text-[#3F3F46]">
                      {t.rich(messageKey, {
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
                    {log.added.length + log.removed.length > 0 ? (
                      <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {log.added.map((permission) => (
                          <span key={`+${permission}`} className="font-medium text-emerald-700">
                            + {tStaff(`permissionShort.${permission}`)}
                          </span>
                        ))}
                        {log.removed.map((permission) => (
                          <span key={`-${permission}`} className="font-medium text-rose-600">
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

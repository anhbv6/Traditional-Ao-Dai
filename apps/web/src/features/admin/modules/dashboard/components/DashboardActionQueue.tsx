"use client";

import { Boxes, ChevronRight, CircleCheck, LifeBuoy, MessageSquareText, ShoppingBag, UserCheck, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS } from "@/features/admin/core/ui";
import { type DashboardActionQueue } from "../types/dashboard.types";

interface QueueRow {
  key: keyof DashboardActionQueue;
  count: number;
  href: string;
  icon: LucideIcon;
  urgent?: boolean;
}

/**
 * Khối "Cần xử lý ngay" ở cột phải Dashboard: gom toàn bộ điểm nóng vận hành thật
 * (đơn chờ xác nhận, yêu cầu phê duyệt, phiếu bảo hành mới, SKU sắp hết, đánh giá chờ duyệt) theo đúng quyền.
 */
export function DashboardActionQueueCard({
  queue,
  isLoading,
}: {
  queue?: DashboardActionQueue;
  isLoading?: boolean;
}) {
  const t = useTranslations("AdminPage.dashboard.actionQueue");

  const items: QueueRow[] = queue
    ? [
        ...(queue.pendingApprovals && queue.pendingApprovals > 0
          ? [{ key: "pendingApprovals" as const, count: queue.pendingApprovals, href: "/admin/approvals", icon: UserCheck, urgent: true }]
          : []),
        ...(queue.pendingOrders && queue.pendingOrders > 0
          ? [{ key: "pendingOrders" as const, count: queue.pendingOrders, href: "/admin/orders", icon: ShoppingBag, urgent: true }]
          : []),
        ...(queue.newReturns && queue.newReturns > 0
          ? [{ key: "newReturns" as const, count: queue.newReturns, href: "/admin/returns", icon: LifeBuoy, urgent: true }]
          : []),
        ...(queue.lowStockSkus && queue.lowStockSkus > 0
          ? [{ key: "lowStockSkus" as const, count: queue.lowStockSkus, href: "/admin/inventory/skus", icon: Boxes }]
          : []),
        ...(queue.pendingReviews && queue.pendingReviews > 0
          ? [{ key: "pendingReviews" as const, count: queue.pendingReviews, href: "/admin/reviews/products", icon: MessageSquareText }]
          : []),
      ]
    : [];

  const totalCount = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className={cn(ADMIN_CARD_CLASS, "flex flex-col")}>
      <header className="flex items-center justify-between gap-3 border-b border-dashed border-[#E4E4E7] px-5 py-4">
        <h2 className="text-lg font-semibold text-[#09090B]">{t("title")}</h2>
        {!isLoading && totalCount > 0 && (
          <span className="font-mono text-xs font-semibold tabular-nums text-amber-700">{totalCount}</span>
        )}
      </header>

      {isLoading || !queue ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-[#F4F4F5]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-2.5 px-5 py-6 text-xs text-[#71717A]">
          <CircleCheck size={16} className="shrink-0 text-emerald-600" aria-hidden />
          <span>{t("empty")}</span>
        </div>
      ) : (
        <ul className="divide-y divide-dashed divide-[#E4E4E7] px-2 py-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[#FAFAFA]"
                >
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full",
                      item.urgent ? "bg-amber-50 text-amber-700" : "bg-[#F4F4F5] text-[#52525B]"
                    )}
                  >
                    <Icon size={15} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#09090B]">
                    {t(`items.${item.key}`)}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-sm font-semibold tabular-nums",
                      item.urgent ? "text-amber-700" : "text-[#09090B]"
                    )}
                  >
                    {item.count}
                  </span>
                  <ChevronRight
                    size={14}
                    aria-hidden
                    className="shrink-0 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#09090B]"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

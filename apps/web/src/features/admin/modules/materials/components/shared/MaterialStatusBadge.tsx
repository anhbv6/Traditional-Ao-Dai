"use client";

import { useTranslations } from "next-intl";
import { type MaterialStatus } from "@repo/shared/materials";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<MaterialStatus, string> = {
  DRAFT: "bg-[#F4F4F5] text-[#71717A]",
  READY: "bg-blue-50 text-blue-700",
  PUBLISHED: "bg-emerald-50 text-emerald-700",
  PAUSED: "bg-amber-50 text-amber-700",
  DISCONTINUED: "bg-rose-50 text-rose-700",
};

/** Nhãn trạng thái chất liệu thống nhất ở danh sách và hồ sơ. */
export function MaterialStatusBadge({ status, className }: { status: MaterialStatus; className?: string }) {
  const t = useTranslations("AdminPage.materials.status");
  return <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium", STATUS_STYLES[status], className)}>
    <span className="size-1.5 rounded-full bg-current" aria-hidden />
    {t(status)}
  </span>;
}

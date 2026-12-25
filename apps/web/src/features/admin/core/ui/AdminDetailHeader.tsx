"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { AdminTooltip } from "./AdminTooltip";
import { AdminUnsavedChangesDialog } from "./AdminUnsavedChangesDialog";

interface AdminDetailHeaderProps {
  /** Màn danh sách để quay lại */
  backHref: string;
  backLabel: string;
  title: string;
  titleClassName?: string;
  /** Ô icon trước tiêu đề (VD phân biệt loại đối tượng) */
  icon?: ReactNode;
  /** Nhãn trạng thái cạnh tiêu đề */
  badge?: ReactNode;
  /** Dòng phụ dưới tiêu đề (mã, slug, "chưa lưu"…) */
  subtitle?: ReactNode;
  /** Nút thao tác bên phải (xem trước, xóa, lưu…) */
  actions?: ReactNode;
  /** Cờ cảnh báo thay đổi chưa lưu (isDirty) — tự động kích hoạt bảo vệ khi rời trang */
  isDirty?: boolean;
}

const SCROLL_THRESHOLD = 12;

function subscribeWindowScroll(onStoreChange: () => void) {
  window.addEventListener("scroll", onStoreChange, { passive: true });
  return () => window.removeEventListener("scroll", onStoreChange);
}

function getIsScrolled() {
  return window.scrollY > SCROLL_THRESHOLD;
}

function getServerIsScrolled() {
  return false;
}

/**
 * Thanh đầu DÙNG CHUNG cho mọi màn chi tiết admin (Option 2 + 3):
 * - Đầu trang: phẳng gọn không viền đáy, nút quay về vuông `[←]` (tooltip tên danh sách) + tiêu đề 18–20px + badge + nút bên phải,
 *   cao tối thiểu 62px (`lg:min-h-[62px] lg:mb-3!`) để thẳng tâm với thẻ tài khoản và thẳng mép trên với cột phải.
 * - Khi cuộn trang: nối sát mép trên (`top-14 lg:top-0`, `rounded-t-none rounded-b-2xl border-t-0`) và mở rộng nhẹ hai bên
 *   (`-mx-2 sm:-mx-3`) với lớp nổi `.admin-floating`, không để lộ khoảng trống hay nội dung trôi lọt phía trên thanh.
 * - Tự động tích hợp cơ chế bảo vệ thay đổi chưa lưu khi truyền `isDirty`.
 */
export function AdminDetailHeader({
  backHref,
  backLabel,
  title,
  titleClassName,
  icon,
  badge,
  subtitle,
  actions,
  isDirty,
}: AdminDetailHeaderProps) {
  const isScrolled = useSyncExternalStore(subscribeWindowScroll, getIsScrolled, getServerIsScrolled);

  return (
    <>
      {isDirty !== undefined && <AdminUnsavedChangesDialog isDirty={Boolean(isDirty)} />}
      <header
        className={cn(
          "sticky top-14 z-[45] flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border transition-[background-color,border-color,box-shadow,padding,margin,border-radius] duration-200 lg:top-0 lg:mb-3! lg:min-h-[62px]",
          isScrolled
            ? "admin-shell admin-floating -mx-2 rounded-t-none rounded-b-2xl border-t-0 border-[#E4E4E7] bg-white px-3.5 py-3 sm:-mx-3 sm:px-4"
            : "mx-0 rounded-2xl border-transparent bg-transparent px-0 py-1"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <AdminTooltip content={backLabel}>
            <Link
              href={backHref}
              aria-label={backLabel}
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl border text-[#52525B] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#18181B]/15",
                isScrolled
                  ? "border-[#E4E4E7] bg-[#FAFAFA] hover:border-[#A1A1AA] hover:text-[#09090B]"
                  : "border-[#E4E4E7] bg-white shadow-2xs hover:border-[#A1A1AA] hover:text-[#09090B]"
              )}
            >
              <ArrowLeft size={16} aria-hidden />
            </Link>
          </AdminTooltip>

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              {icon}
              <h1
                className={cn(
                  "min-w-0 truncate text-lg font-semibold tracking-tight text-[#09090B] sm:text-xl",
                  titleClassName
                )}
              >
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && <p className="mt-0.5 truncate text-xs text-[#71717A]">{subtitle}</p>}
          </div>
        </div>

        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
    </>
  );
}

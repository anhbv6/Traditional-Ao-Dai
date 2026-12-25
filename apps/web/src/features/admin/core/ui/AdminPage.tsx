import React, { type ReactNode } from "react";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminInfoTip } from "./AdminInfoTip";

/**
 * Hệ thống giao diện khu vực quản trị (Admin Design System).
 * Mọi màn admin dùng chung các thành phần dưới đây để đồng bộ khung trang, header, card, trạng thái rỗng.
 * Quy chuẩn màu & chữ: app/[locale]/(admin)/admin/variables.md
 */

/** Lớp chuẩn cho card / panel / bảng dữ liệu của admin */
export const ADMIN_CARD_CLASS = "rounded-xl border border-[#E4E4E7] bg-white shadow-2xs";

/**
 * Khung nội dung một trang admin: full chiều rộng màn hình, cùng lề và khoảng cách giữa các khối.
 * Từ `lg` lề trên/dưới 12px để đỉnh khối đầu tiên thẳng hàng với thẻ menu và thẻ ghi chú.
 */
export function AdminPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("w-full space-y-5 px-4 py-5 sm:space-y-6 sm:px-8 sm:py-8 lg:px-6 lg:py-3", className)}>{children}</div>
  );
}

interface AdminPageHeaderProps {
  /** Icon nhóm chức năng hiển thị cạnh eyebrow */
  icon?: LucideIcon;
  /** Nhãn nhóm nhỏ phía trên tiêu đề — bỏ trống thì header chỉ còn tiêu đề và mô tả */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Thông tin tóm tắt (ví dụ "12 đơn hàng") hiển thị bên phải khi không có actions */
  meta?: ReactNode;
  /** Bộ lọc / nút thao tác bên phải */
  actions?: ReactNode;
}

/**
 * Header tối giản 1 dòng (kiểu Linear / Vercel) dùng chung cho mọi trang admin:
 * - Trái: `[Icon] Nhóm / Tiêu đề ⓘ` (mô tả dài cất vào tooltip `AdminInfoTip`, không lặp khi `eyebrow === title`).
 * - Phải: nút thao tác (`actions`) hoặc thông tin tóm tắt (`meta`), căn giữa theo chiều dọc.
 * - Trên `lg+` cao tối thiểu 62px và `mb-3` để thẳng hàng ngang với thẻ tài khoản và thẻ bộ lọc ở cột phải.
 */
export function AdminPageHeader({ icon: Icon, eyebrow, title, description, meta, actions }: AdminPageHeaderProps) {
  const showEyebrow = Boolean(eyebrow && eyebrow.trim().toLowerCase() !== title.trim().toLowerCase());

  return (
    <header className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2.5 lg:mb-3! lg:min-h-[62px]">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {showEyebrow ? (
          <>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[#71717A]">
              {Icon && <Icon size={15} className="shrink-0 text-[#A1A1AA]" aria-hidden="true" />}
              <span>{eyebrow}</span>
            </span>
            <span aria-hidden="true" className="select-none text-sm text-[#D4D4D8]">
              /
            </span>
          </>
        ) : (
          Icon && <Icon size={17} className="shrink-0 text-[#71717A]" aria-hidden="true" />
        )}
        <div className="flex min-w-0 items-center gap-1">
          <h1 className="truncate text-lg font-semibold tracking-tight text-[#09090B] sm:text-xl">{title}</h1>
          {description && <AdminInfoTip content={description} popupClassName="max-w-[300px]" />}
        </div>
      </div>

      {(actions || meta) && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs text-[#71717A]">{actions ?? meta}</div>
      )}
    </header>
  );
}

/**
 * Số liệu nổi bật trong meta của header (font mono theo quy chuẩn KPI)
 */
export function AdminMetaValue({ children }: { children: ReactNode }) {
  return <span className="font-mono font-semibold text-[#09090B]">{children}</span>;
}

/**
 * Nhóm nút lọc dạng segmented control (dùng cho bộ lọc trạng thái / thời gian)
 */
export function AdminSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex select-none gap-1 rounded-lg border border-[#E4E4E7] bg-white p-1 shadow-2xs">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          disabled={disabled}
          className={cn(
            "cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 disabled:cursor-default",
            value === option.value ? "bg-[#18181B] text-white shadow-2xs" : "text-[#71717A] hover:text-[#09090B]"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Nút phụ (làm mới, thao tác phụ) cùng kiểu cho mọi trang
 */
export function AdminSecondaryButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-semibold text-[#3F3F46] shadow-2xs transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

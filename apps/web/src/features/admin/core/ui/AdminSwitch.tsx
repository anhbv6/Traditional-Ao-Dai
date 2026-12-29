"use client";

import { cn } from "@/lib/utils";

/**
 * Công tắc bật / tắt đơn sắc của admin (bật = nền đen). Dùng độc lập trong bảng / danh sách — cần `label` cho đọc màn hình.
 * Trong form có nhãn bên cạnh thì bọc bằng `<label>` và vẫn truyền `label`.
 */
export function AdminSwitch({
  checked,
  onChange,
  label,
  size = "md",
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
}) {
  const isSm = size === "sm";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#18181B]/25 disabled:cursor-not-allowed disabled:opacity-50",
        isSm ? "h-5 w-9" : "h-6 w-11",
        checked ? "bg-[#18181B]" : "bg-[#E4E4E7] hover:bg-[#D4D4D8]",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "rounded-full bg-white shadow-xs transition-transform duration-200",
          isSm ? "size-4" : "size-5",
          checked ? (isSm ? "translate-x-[18px]" : "translate-x-[22px]") : "translate-x-0.5"
        )}
      />
    </button>
  );
}

"use client";

import { type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** Checkbox đơn sắc theo quy chuẩn admin (mặc định của ui/checkbox là màu thương hiệu storefront) */
export function AdminCheckbox({
  checked,
  indeterminate,
  onChange,
  label,
  disabled,
  className,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Checkbox
      checked={checked}
      indeterminate={indeterminate}
      onCheckedChange={onChange}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "size-[18px] rounded-[5px] border-[#D4D4D8] bg-white shadow-none hover:border-[#18181B] focus-visible:border-[#18181B] focus-visible:ring-[#18181B]/15 data-checked:border-[#18181B] data-checked:bg-[#18181B]",
        className
      )}
    />
  );
}

/**
 * Hàng checkbox chuẩn trong form / dialog admin: ô tích đặt bên trái sát nhãn, bấm được cả vùng chữ.
 */
export function AdminCheckboxField({
  checked,
  onChange,
  label,
  hint,
  ariaLabel,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  const computedAriaLabel = ariaLabel ?? (typeof label === "string" ? label : "");

  return (
    <label
      className={cn(
        "flex items-center gap-2.5 select-none",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        className
      )}
    >
      <AdminCheckbox
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        label={computedAriaLabel}
        className="shrink-0"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-5 text-[#09090B]">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-4 text-[#71717A]">{hint}</span>}
      </span>
    </label>
  );
}

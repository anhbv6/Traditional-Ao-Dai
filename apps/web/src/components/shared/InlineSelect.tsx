"use client";

import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface InlineSelectOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface InlineSelectProps<T extends string = string> {
  /** Nhãn tiền tố đặt trước giá trị (VD "Sắp xếp", "Kích thước") */
  label: string;
  options: readonly InlineSelectOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  /** Nhãn hiển thị tùy chỉnh thay cho label của option đang chọn (VD khi ghép nhiều lựa chọn) */
  displayValue?: string;
  placeholder?: string;
  /** Tô đậm màu thương hiệu cho giá trị đang chọn (VD khi bộ lọc khác mặc định) */
  highlightValue?: boolean;
  align?: "start" | "center" | "end";
  size?: "sm" | "md";
  triggerClassName?: string;
  contentClassName?: string;
  valueClassName?: string;
}

const TRIGGER_SIZE_CLASS: Record<NonNullable<InlineSelectProps["size"]>, string> = {
  sm: "h-8 text-[13px]",
  md: "h-9 text-sm",
};

const INLINE_TRIGGER_CLASS =
  "group/ctrl w-auto cursor-pointer gap-1.5 rounded-none border-0 bg-transparent px-0 shadow-none hover:bg-transparent focus-visible:ring-0 data-[popup-open]:bg-transparent";

const DROPDOWN_CONTENT_CLASS =
  "min-w-44 rounded-[3px] border border-(--border) bg-(--bg-card) text-(--text-main) shadow-[0_10px_28px_-14px_rgba(42,37,37,0.28)] ring-0";

const DROPDOWN_ITEM_CLASS =
  "cursor-pointer rounded-[2px] py-1.5 pl-2.5 pr-8 text-[13.5px] text-(--text-main)/85 transition-colors data-[highlighted]:bg-(--bg-secondary)/70 data-[highlighted]:text-(--text-main) data-[selected]:bg-(--primary-color)/[0.08] data-[selected]:font-medium data-[selected]:text-(--primary-ink) [&_svg]:size-3.5 [&_svg]:text-(--primary-ink)!";

/**
 * Dropdown chọn một dạng chữ tối giản (inline) dùng chung trên storefront cho thanh sắp xếp & bộ lọc nhanh
 * (màn danh sách sản phẩm, khu đánh giá chi tiết sản phẩm…).
 */
export function InlineSelect<T extends string = string>({
  label,
  options,
  value,
  onValueChange,
  displayValue,
  placeholder,
  highlightValue = false,
  align = "end",
  size = "md",
  triggerClassName,
  contentClassName,
  valueClassName,
}: InlineSelectProps<T>) {
  const selectedLabel = options.find((option) => option.value === value)?.label;

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next) onValueChange(next as T);
      }}
    >
      <SelectTrigger
        aria-label={label}
        className={cn(INLINE_TRIGGER_CLASS, TRIGGER_SIZE_CLASS[size], triggerClassName)}
      >
        <span className="text-(--text-light)">{label}:</span>
        {displayValue !== undefined ? (
          <span
            className={cn(
              "truncate transition-colors group-hover/ctrl:text-(--primary-ink)",
              highlightValue ? "font-medium text-(--primary-ink)" : "text-(--text-main)",
              valueClassName,
            )}
          >
            {displayValue}
          </span>
        ) : (
          <SelectValue
            placeholder={placeholder}
            className={cn(
              "transition-colors group-hover/ctrl:text-(--primary-ink)",
              highlightValue ? "font-medium text-(--primary-ink)" : "text-(--text-main)",
              valueClassName,
            )}
          >
            {() => selectedLabel ?? placeholder ?? ""}
          </SelectValue>
        )}
      </SelectTrigger>

      <SelectContent align={align} className={cn(DROPDOWN_CONTENT_CLASS, contentClassName)}>
        <SelectGroup className="p-0">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className={DROPDOWN_ITEM_CLASS}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

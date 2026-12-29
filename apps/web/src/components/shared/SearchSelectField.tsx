"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";
import { AlertCircle, Check, ChevronDown, Search, X } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { FLOATING_COLLISION_PADDING, FLOATING_SURFACE_CLASS, FLOATING_TOP_BAR_CLASS } from "./floatingSurface";

export interface SearchSelectFieldOption {
  value: string;
  label: string;
  sublabel?: string;
  keywords?: string;
  disabled?: boolean;
}

export interface SearchSelectFieldProps {
  label?: ReactNode;
  options: readonly SearchSelectFieldOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  error?: ReactNode | boolean;
  helperText?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  required?: boolean;
  clearable?: boolean;
  size?: "sm" | "md" | "lg";
  id?: string;
  className?: string;
  labelClassName?: string;
  triggerClassName?: string;
}

const SIZE_CLASS: Record<NonNullable<SearchSelectFieldProps["size"]>, string> = {
  sm: "h-9 text-[13px]",
  md: "h-10 text-sm",
  lg: "h-11 text-sm",
};

/** Chuẩn hóa chuỗi tiếng Việt bỏ dấu để tìm nhanh tỉnh/thành, phường/xã */
export function foldVietnameseText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

/**
 * Ô chọn một có thanh tìm kiếm không dấu tiếng Việt dùng chung toàn storefront
 * (tham khảo mẫu `AdminSearchSelect` của khu quản trị, chuẩn token giao diện storefront):
 * - Khớp chiều cao, nhãn và viền với `TextField` `appearance="outline"`.
 * - Hỗ trợ tìm nhanh danh sách dài (34 tỉnh/thành, hàng trăm phường/xã) không cần gõ dấu.
 */
export function SearchSelectField({
  label,
  options,
  value,
  onValueChange,
  placeholder,
  searchPlaceholder,
  emptyText = "—",
  error,
  helperText,
  loading = false,
  disabled = false,
  required = false,
  clearable = false,
  size = "md",
  id: idProp,
  className,
  labelClassName,
  triggerClassName,
}: SearchSelectFieldProps) {
  const autoId = useId();
  const id = idProp ?? `ssf-${autoId}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const hasError = Boolean(error);
  const errorMessage = typeof error === "boolean" ? null : error;
  const isDisabled = disabled || loading;
  const selected = options.find((option) => option.value === value);

  const filtered = useMemo(() => {
    const q = foldVietnameseText(query);
    if (!q) return options;
    return options.filter((option) => {
      const haystack = foldVietnameseText(`${option.label} ${option.sublabel ?? ""} ${option.keywords ?? ""}`);
      return haystack.includes(q);
    });
  }, [options, query]);

  const handleOpenChange = (next: boolean) => {
    if (!next) setQuery("");
    setOpen(next);
  };

  return (
    <div data-slot="search-select-field" data-invalid={hasError || undefined} className={cn("group/field w-full", className)}>
      {label ? (
        <label
          htmlFor={id}
          className={cn(
            "block text-[11px] font-semibold uppercase tracking-[2px] text-(--text-light) transition-colors duration-200 group-focus-within/field:text-(--primary-ink)",
            hasError && "text-(--destructive) group-focus-within/field:text-(--destructive)",
            isDisabled && "opacity-55",
            labelClassName
          )}
        >
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-1 text-(--destructive)">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <Popover.Root open={open} onOpenChange={handleOpenChange}>
        <Popover.Trigger
          id={id}
          type="button"
          disabled={isDisabled}
          aria-invalid={hasError || undefined}
          aria-expanded={open}
          aria-haspopup="listbox"
          className={cn(
            "flex w-full cursor-pointer items-center gap-2 border bg-(--bg-card) px-3 text-left text-(--text-main) outline-none transition-[border-color,box-shadow] duration-200",
            Boolean(label) && "mt-2",
            SIZE_CLASS[size],
            hasError
              ? "border-(--destructive)"
              : "border-(--border) hover:border-[color-mix(in_oklab,var(--primary-color)_45%,var(--border))] focus-visible:border-(--primary-color) data-[popup-open]:border-(--primary-color)",
            "focus-visible:ring-2 focus-visible:ring-(--ring)/30",
            "disabled:cursor-not-allowed disabled:bg-(--bg-secondary)/40 disabled:opacity-60",
            triggerClassName
          )}
        >
          <span
            className={cn(
              "min-w-0 flex-1 truncate",
              !selected && "text-[color-mix(in_oklab,var(--text-light)_60%,transparent)]"
            )}
          >
            {loading ? placeholder : (selected?.label ?? placeholder)}
          </span>

          {clearable && value && !isDisabled ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear"
              onClick={(event) => {
                event.stopPropagation();
                onValueChange("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onValueChange("");
                }
              }}
              className="grid size-5 shrink-0 cursor-pointer place-items-center text-(--text-light) hover:text-(--text-main)"
            >
              <X size={13} aria-hidden="true" />
            </span>
          ) : null}

          {loading ? (
            <Spinner aria-hidden="true" className="size-4 shrink-0 text-(--text-light)" />
          ) : (
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={cn("shrink-0 text-(--text-light) transition-transform duration-200", open && "rotate-180")}
            />
          )}
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Positioner
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={FLOATING_COLLISION_PADDING}
            className="z-[100] outline-none"
          >
            <Popover.Popup
              initialFocus={inputRef}
              className={cn(FLOATING_SURFACE_CLASS, "w-[var(--anchor-width)] min-w-[230px] overflow-hidden")}
            >
              <span aria-hidden="true" className={FLOATING_TOP_BAR_CLASS} />
              <div className="flex items-center gap-2 border-b border-(--border) px-3 py-2">
                <Search size={14} aria-hidden="true" className="shrink-0 text-(--text-light)" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={searchPlaceholder ?? placeholder}
                  className="w-full min-w-0 bg-transparent text-[13px] text-(--text-main) outline-none placeholder:text-(--text-light)/60"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="grid size-5 shrink-0 cursor-pointer place-items-center text-(--text-light) hover:text-(--text-main)"
                  >
                    <X size={13} />
                  </button>
                ) : null}
              </div>

              <ul
                role="listbox"
                data-lenis-prevent
                className="scrollbar-brand max-h-60 overflow-y-auto overscroll-contain py-1"
              >
                {filtered.length === 0 ? (
                  <li className="px-3.5 py-5 text-center text-xs text-(--text-light)">{emptyText}</li>
                ) : (
                  filtered.map((option) => {
                    const isSelected = option.value === value;
                    return (
                      <li key={option.value} role="option" aria-selected={isSelected}>
                        <button
                          type="button"
                          disabled={option.disabled}
                          onClick={() => {
                            onValueChange(option.value);
                            setOpen(false);
                            setQuery("");
                          }}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-left text-[13px] text-(--text-main) transition-colors hover:bg-(--bg-main) hover:text-(--primary-ink) disabled:cursor-not-allowed disabled:opacity-45",
                            isSelected && "bg-(--bg-main) font-semibold text-(--primary-ink)"
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{option.label}</span>
                            {option.sublabel ? (
                              <span className="block truncate text-[11px] font-normal text-(--text-light)">
                                {option.sublabel}
                              </span>
                            ) : null}
                          </span>
                          {isSelected ? <Check size={14} className="shrink-0 text-(--primary-ink)" aria-hidden="true" /> : null}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      {errorMessage || helperText ? (
        <div className="mt-1.5 space-y-0.5 text-xs leading-5">
          {errorMessage ? (
            <p role="alert" className="flex items-start gap-1.5 text-(--destructive) motion-safe:animate-shake">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </p>
          ) : null}
          {helperText ? <p className="text-(--text-light)">{helperText}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

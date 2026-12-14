"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminInfoTip, AdminSwitch } from "@/features/admin/core/ui";

/** Nhóm cấu hình trong dialog, với tiêu đề hoặc thao tác khi cần */
export function SettingsSection({
  title,
  description,
  aside,
  children,
  id,
}: {
  title?: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section id={id}>
      {(title || aside) && (
        <header className="mb-4 flex items-start justify-end gap-3">
          {title && (
            <div className="min-w-0 flex-1">
              <h3 className="text-body font-semibold text-[#09090B]">{title}</h3>
              {description && <p className="mt-0.5 text-xs text-[#71717A]">{description}</p>}
            </div>
          )}
          {aside && <div className="flex shrink-0 items-center gap-2">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** Một dòng bật / tắt: nhãn + giải thích bên trái, công tắc bên phải */
export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Ô phụ hiện khi bật (VD ngưỡng, phí) */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("py-3.5", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#3F3F46]">{label}</p>
          {hint && <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{hint}</p>}
        </div>
        <AdminSwitch checked={checked} onChange={onChange} label={label} disabled={disabled} />
      </div>
      {checked && children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Nhãn nhỏ + ⓘ cho ô trong lưới số liệu */
export function MiniLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <span className="flex items-center gap-1 text-xs text-[#71717A]">
      {children}
      {hint && <AdminInfoTip content={hint} />}
    </span>
  );
}

/** Số tiền đọc từ chuỗi đã mask (bỏ mọi ký tự không phải số) */
export const parseDigits = (raw: string): number | null => (raw.replace(/\D/g, "") ? Number(raw.replace(/\D/g, "")) : null);
/** Giá trị cho ô có `mask="currency"`: truyền chuỗi số thô — mask tự thêm dấu ngăn cách (chuỗi đã có dấu "." bị hiểu là phần thập phân) */
export const formatDigits = (value: number | null) => (value === null ? "" : String(value));

export interface SearchSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  keywords?: string;
  icon?: ReactNode;
}

const foldSearchText = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

/**
 * Ô chọn một có tìm kiếm không dấu tiếng Việt (dùng cho danh sách dài như 50+ ngân hàng VietQR, 34 tỉnh, phường/xã).
 * Đồng bộ kiểu nút và viền đơn sắc của AdminFilterSelect.
 */
export function AdminSearchSelect({
  label,
  value,
  options,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled = false,
  loading = false,
  clearable = false,
  className,
}: {
  label?: string;
  value: string;
  options: SearchSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  loading?: boolean;
  clearable?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((item) => item.value === value);

  const filtered = useMemo(() => {
    const q = foldSearchText(query);
    if (!q) return options;
    return options.filter((item) => {
      const haystack = foldSearchText(`${item.label} ${item.sublabel ?? ""} ${item.keywords ?? ""}`);
      return haystack.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative flex h-10 min-w-0", className)}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => {
            if (prev) setQuery("");
            return !prev;
          });
        }}
        className={cn(
          "flex h-full w-full min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-3 text-left text-sm transition-colors outline-none hover:border-[#D4D4D8] focus-visible:border-[#18181B] disabled:cursor-not-allowed disabled:bg-[#FAFAFA] disabled:text-[#A1A1AA]"
        )}
      >
        {label && (
          <>
            <span className="shrink-0 text-xs font-medium text-[#71717A]">{label}</span>
            <span className="h-3.5 w-px shrink-0 bg-[#E4E4E7]" aria-hidden />
          </>
        )}
        {!loading && selected?.icon && <span className="shrink-0">{selected.icon}</span>}
        <span className={cn("min-w-0 flex-1 truncate", selected ? "text-[#09090B]" : "text-[#A1A1AA]")}>
          {loading ? "…" : (selected?.label ?? placeholder ?? "")}
        </span>
        {clearable && value && !disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear"
            onClick={(event) => {
              event.stopPropagation();
              onChange("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onChange("");
              }
            }}
            className="grid size-5 shrink-0 cursor-pointer place-items-center rounded text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            <X size={13} aria-hidden />
          </span>
        )}
        <ChevronDown size={15} className={cn("shrink-0 text-[#71717A] transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-50 w-full overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-[#E4E4E7] px-2.5 py-2">
            <Search size={14} className="shrink-0 text-[#71717A]" aria-hidden />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder ?? placeholder}
              className="w-full min-w-0 bg-transparent text-sm text-[#09090B] outline-none placeholder:text-[#A1A1AA]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="grid size-5 shrink-0 cursor-pointer place-items-center rounded text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#09090B]"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <ul role="listbox" className="max-h-64 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <li className="px-2.5 py-4 text-center text-xs text-[#71717A]">{emptyText ?? "—"}</li>
            ) : (
              filtered.map((item) => {
                const isSelected = item.value === value;
                return (
                  <li key={item.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(item.value);
                        setOpen(false);
                        setQuery("");
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-[#F4F4F5]",
                        isSelected && "bg-[#F4F4F5] font-medium text-[#09090B]"
                      )}
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-2.5">
                        {item.icon && <span className="shrink-0">{item.icon}</span>}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[#09090B]">{item.label}</span>
                          {item.sublabel && <span className="block truncate text-2xs text-[#71717A]">{item.sublabel}</span>}
                        </span>
                      </span>
                      {isSelected && <Check size={14} className="shrink-0 text-[#18181B]" aria-hidden />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

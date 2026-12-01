"use client";

import { useMemo, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AppMenu } from "@/components/shared/AppMenu";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS } from "./AdminPage";

/** Checkbox đơn sắc theo quy chuẩn admin (mặc định của ui/checkbox là màu thương hiệu storefront) */
export function AdminCheckbox({
  checked,
  indeterminate,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Checkbox
      checked={checked}
      indeterminate={indeterminate}
      onCheckedChange={onChange}
      aria-label={label}
      disabled={disabled}
      className="size-[18px] rounded-[5px] border-[#D4D4D8] bg-white shadow-none hover:border-[#18181B] focus-visible:border-[#18181B] focus-visible:ring-[#18181B]/15 data-checked:border-[#18181B] data-checked:bg-[#18181B]"
    />
  );
}

const STATUS_DOT_CLASS = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  neutral: "bg-[#A1A1AA]",
} as const;

export type AdminStatusTone = keyof typeof STATUS_DOT_CLASS;

/** Trạng thái dạng chấm màu + chữ — kiểu hiển thị trạng thái trong AdminDataTable (không dùng pill nền màu) */
export function AdminStatusText({ tone, children }: { tone: AdminStatusTone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs text-[#3F3F46]">
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATUS_DOT_CLASS[tone])} />
      {children}
    </span>
  );
}

/** Nút icon của cột thao tác (thường là nút ⋯ mở menu) */
export const ADMIN_ROW_ICON_BUTTON_CLASS =
  "grid size-8 cursor-pointer place-items-center rounded-lg text-[#71717A] outline-none transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B] focus-visible:ring-2 focus-visible:ring-[#18181B]/15 disabled:cursor-not-allowed disabled:opacity-50 data-popup-open:bg-[#F4F4F5] data-popup-open:text-[#09090B]";

export interface AdminTableColumn<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** Áp cho cả th và td — độ rộng hoặc ẩn theo bề rộng bảng (`hidden @4xl:table-cell` — thẻ bảng là container) hay breakpoint màn hình */
  className?: string;
}

export interface AdminTablePagination {
  /** Trang hiện tại (bắt đầu từ 1) */
  page: number;
  /** Số dòng trên một trang */
  pageSize: number;
  /** Tổng số dòng dữ liệu. Nếu không truyền, mặc định tính theo rows.length */
  totalItems?: number;
  /** Callback khi chuyển trang */
  onPageChange: (page: number) => void;
  /** Các tùy chọn số dòng/trang, ví dụ [10, 20, 50] */
  pageSizeOptions?: number[];
  /** Callback khi đổi số dòng/trang */
  onPageSizeChange?: (pageSize: number) => void;
  /** Tự động slice rows nếu là phân trang client-side (mặc định: true nếu totalItems bằng rows.length hoặc không truyền) */
  clientSide?: boolean;
}

function getPageNumbers(currentPage: number, totalPages: number): (number | "...")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

interface AdminDataTableProps<T> {
  rows: T[];
  columns: AdminTableColumn<T>[];
  getRowId: (row: T) => string;
  /** Chọn nhiều dòng — có thì hiện cột checkbox; khi đã chọn, thanh thao tác hàng loạt đè lên hàng tiêu đề */
  selection?: {
    selectedIds: Set<string>;
    onChange: (ids: Set<string>) => void;
    selectAllLabel: string;
    rowLabel: (row: T) => string;
    /** Nội dung bên trái thanh hàng loạt, ví dụ "Đã chọn 3 sản phẩm" */
    summary: (count: number) => ReactNode;
    /** Các nút thao tác hàng loạt */
    actions: ReactNode;
  };
  /** Thao tác cuối dòng — một nút ⋯ (menu) gom mọi thao tác, luôn hiện */
  rowActions?: (row: T) => ReactNode;
  /** Nhãn ẩn cho cột thao tác (đọc màn hình) */
  actionsLabel?: string;
  /** Bố cục một dòng ở màn nhỏ (dưới `md`) — bỏ trống thì màn nhỏ cuộn ngang bảng */
  mobileRow?: (row: T) => ReactNode;
  /** Hiện khi `rows` rỗng */
  empty?: ReactNode;
  /** Bề rộng tối thiểu của bảng trước khi cuộn ngang */
  minWidth?: number;
  /** Dòng đang được trỏ từ nơi khác (vd sơ đồ đi kèm) — tô nền như dòng đang rê chuột */
  activeRowId?: string | null;
  /** Rê chuột vào / ra một dòng (null khi rời) — để đồng bộ với thành phần đi kèm */
  onRowHover?: (row: T | null) => void;
  className?: string;
  /** Banner hiển thị phía trên bảng (bên trong card bo góc) — ví dụ tiêu chí sắp xếp */
  topBanner?: ReactNode;
  /** Hàng bổ sung ở cuối tbody (thường là hàng bấm thêm dòng mới) */
  appendRow?: ReactNode;
  /** Giới hạn chiều cao tối đa cho phần bảng có cuộn dọc (VD: "max-h-[380px]") */
  maxHeight?: string;
  /** Cấu hình phân trang tích hợp sẵn */
  pagination?: AdminTablePagination;
}

/** Thanh phân trang chuẩn admin — dùng trong AdminDataTable và các bảng chuyên biệt (VD bảng tiến trình xưởng may) */
export function AdminPaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: number[];
  onPageSizeChange?: (pageSize: number) => void;
}) {
  const t = useTranslations("AdminPage");
  const locale = useLocale();
  if (totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / (pageSize || 1)));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#E4E4E7] bg-[#FAFAFA]/70 px-4 py-3 text-xs text-[#71717A]">
      <div className="flex items-center gap-3">
        <span>
          {t("pagination.showing", {
            from: Math.min(totalItems, (page - 1) * pageSize + 1).toLocaleString(locale === "vi" ? "vi-VN" : "en-US"),
            to: Math.min(totalItems, page * pageSize).toLocaleString(locale === "vi" ? "vi-VN" : "en-US"),
            total: totalItems.toLocaleString(locale === "vi" ? "vi-VN" : "en-US"),
          })}
        </span>

        {pageSizeOptions && onPageSizeChange && (
          <div className="flex items-center gap-2 border-l border-dashed border-[#E4E4E7] pl-3">
            <span className="text-xs text-[#71717A]">{t("pagination.perPage")}:</span>
            <AppMenu
              tone="admin"
              side="top"
              align="start"
              sideOffset={6}
              width="trigger"
              className="w-[var(--anchor-width)] p-1 [&_[role=menuitemradio]]:min-h-7 [&_[role=menuitemradio]]:gap-1 [&_[role=menuitemradio]]:px-2 [&_[role=menuitemradio]]:font-mono [&_[role=menuitemradio]]:text-xs [&_[role=menuitemradio][data-checked]]:bg-[#F4F4F5]"
              selection={{
                value: String(pageSize),
                onValueChange: (val) => onPageSizeChange(Number(val)),
              }}
              items={pageSizeOptions.map((opt) => ({
                key: String(opt),
                label: String(opt),
              }))}
              trigger={
                <button
                  type="button"
                  aria-label={`${t("pagination.perPage")}: ${pageSize}`}
                  className="group inline-flex h-8 w-15 cursor-pointer items-center justify-between gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 font-mono text-xs font-medium text-[#09090B] shadow-2xs outline-none transition-colors hover:border-[#A1A1AA] hover:bg-[#FAFAFA] focus-visible:border-[#18181B] data-popup-open:border-[#18181B]"
                >
                  <span>{pageSize}</span>
                  <ChevronDown
                    size={13}
                    aria-hidden
                    className="shrink-0 text-[#71717A] transition-transform duration-200 group-data-popup-open:rotate-180"
                  />
                </button>
              }
            />
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label={t("pagination.prev")}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#3F3F46] transition-colors hover:border-[#A1A1AA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:border-[#E4E4E7]/60 disabled:bg-[#FAFAFA] disabled:text-[#A1A1AA]"
          >
            <ChevronLeft size={14} aria-hidden />
            <span className="hidden sm:inline">{t("pagination.prev")}</span>
          </button>

          <div className="flex items-center gap-1">
            {getPageNumbers(page, totalPages).map((p, idx) =>
              p === "..." ? (
                <span key={`dots-${idx}`} className="grid size-8 place-items-center text-xs text-[#A1A1AA]">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  aria-current={p === page ? "page" : undefined}
                  onClick={() => onPageChange(p as number)}
                  className={cn(
                    "grid size-8 cursor-pointer place-items-center rounded-lg font-mono text-xs font-medium transition-colors",
                    p === page
                      ? "border border-[#18181B] bg-[#18181B] font-semibold text-white shadow-2xs"
                      : "border border-[#E4E4E7] bg-white text-[#3F3F46] hover:border-[#A1A1AA] hover:text-[#09090B]"
                  )}
                >
                  {p}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label={t("pagination.next")}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#3F3F46] transition-colors hover:border-[#A1A1AA] hover:text-[#09090B] disabled:cursor-not-allowed disabled:border-[#E4E4E7]/60 disabled:bg-[#FAFAFA] disabled:text-[#A1A1AA]"
          >
            <span className="hidden sm:inline">{t("pagination.next")}</span>
            <ChevronRight size={14} aria-hidden />
          </button>
        </nav>
      )}
    </div>
  );
}

/**
 * Bảng danh sách chuẩn của admin — thẻ bo góc tràn viền (overflow-hidden) theo ma trận chuẩn mực,
 * tiêu đề cột nền xám nhẹ `#FAFAFA]/80` chữ 12px, các dòng ngăn cách bằng nét đứt `#E4E4E7`,
 * rê chuột đổi nền `#FAFAFA` mượt mà, hỗ trợ trọn vẹn chọn hàng loạt (checkbox), menu thao tác ⋯ và phân trang tích hợp sẵn.
 */
export function AdminDataTable<T>({
  rows,
  columns,
  getRowId,
  selection,
  rowActions,
  actionsLabel,
  mobileRow,
  empty,
  minWidth = 720,
  activeRowId,
  onRowHover,
  className,
  topBanner,
  appendRow,
  maxHeight,
  pagination,
}: AdminDataTableProps<T>) {
  const isClientSide =
    pagination?.clientSide ??
    (pagination ? pagination.totalItems === undefined || pagination.totalItems === rows.length : false);
  const totalItems = pagination?.totalItems ?? rows.length;
  const pageSize = pagination?.pageSize ?? rows.length;
  const currentPage = pagination?.page ?? 1;

  const displayedRows = useMemo(() => {
    if (!pagination || !isClientSide) return rows;
    const start = (currentPage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, pagination, isClientSide, currentPage, pageSize]);

  if (rows.length === 0) {
    return empty ? (
      <section className={cn(ADMIN_CARD_CLASS, "py-20 text-center text-body text-[#71717A]", className)}>{empty}</section>
    ) : null;
  }

  const selectedCount = selection ? rows.filter((row) => selection.selectedIds.has(getRowId(row))).length : 0;

  const toggleRow = (id: string, checked: boolean) => {
    if (!selection) return;
    const next = new Set(selection.selectedIds);
    if (checked) next.add(id);
    else next.delete(id);
    selection.onChange(next);
  };

  const toggleAll = (checked: boolean) => selection?.onChange(checked ? new Set(rows.map(getRowId)) : new Set());

  const rowCheckbox = (row: T) =>
    selection && (
      <AdminCheckbox
        checked={selection.selectedIds.has(getRowId(row))}
        onChange={(checked) => toggleRow(getRowId(row), checked)}
        label={selection.rowLabel(row)}
      />
    );

  return (
    <section className={cn(ADMIN_CARD_CLASS, "@container overflow-hidden", className)}>
      {topBanner}

      <div className={cn("relative overflow-x-auto", maxHeight && "overflow-y-auto", maxHeight, mobileRow && "hidden md:block")}>
        {selection && selectedCount > 0 && (
          // Thanh hàng loạt đè lên hàng tiêu đề để độ rộng cột và vị trí bảng giữ nguyên khi chọn dòng
          <div className={cn(
            maxHeight ? "sticky top-0 z-20" : "absolute inset-x-0 top-0 z-10",
            "flex h-11 items-center gap-3 border-b border-dashed border-[#E4E4E7] bg-white px-4"
          )}>
            <span className="flex">
              <AdminCheckbox
                checked={selectedCount === rows.length}
                indeterminate={selectedCount > 0 && selectedCount < rows.length}
                onChange={toggleAll}
                label={selection.selectAllLabel}
              />
            </span>
            <span className="mr-auto truncate text-xs font-medium text-[#09090B]">
              {selection.summary(selectedCount)}
            </span>
            <div className="flex items-center gap-2">{selection.actions}</div>
          </div>
        )}
        <table className="w-full border-separate border-spacing-0 text-body" style={{ minWidth }}>
          <thead>
            <tr className="h-11 bg-[#FAFAFA]/80 text-xs font-medium text-[#71717A]">
              {selection && (
                <th className={cn("w-12 border-b border-dashed border-[#E4E4E7] pl-4 pr-1 text-left", maxHeight && "sticky top-0 bg-[#FAFAFA] z-10")}>
                  <span className="flex">
                    <AdminCheckbox
                      checked={selectedCount === rows.length}
                      indeterminate={selectedCount > 0 && selectedCount < rows.length}
                      onChange={toggleAll}
                      label={selection.selectAllLabel}
                    />
                  </span>
                </th>
              )}
              {columns.map((column, index) => {
                const isFirst = !selection && index === 0;
                const isLast = !rowActions && index === columns.length - 1;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    className={cn(
                      "whitespace-nowrap border-b border-dashed border-[#E4E4E7] px-3 py-2.5 text-xs font-medium text-[#71717A]",
                      maxHeight && "sticky top-0 bg-[#FAFAFA] z-10",
                      isFirst && "pl-4",
                      isLast && "pr-4",
                      column.align === "right" ? "text-right" : "text-left",
                      column.className
                    )}
                  >
                    {column.header}
                  </th>
                );
              })}
              {rowActions && (
                <th className={cn("w-12 border-b border-dashed border-[#E4E4E7] pl-1 pr-4 text-right", maxHeight && "sticky top-0 bg-[#FAFAFA] z-10")}>
                  <span className="sr-only">{actionsLabel}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {displayedRows.map((row) => {
              const id = getRowId(row);
              const isSelected = selection?.selectedIds.has(id) ?? false;
              return (
                <tr
                  key={id}
                  data-selected={isSelected || undefined}
                  data-active={activeRowId === id || undefined}
                  onMouseEnter={onRowHover && (() => onRowHover(row))}
                  onMouseLeave={onRowHover && (() => onRowHover(null))}
                  className="group/row transition-colors hover:bg-[#FAFAFA] data-active:bg-[#F4F4F5] data-selected:bg-[#F4F4F5]/70 [&>td]:border-b [&>td]:border-dashed [&>td]:border-[#E4E4E7] last:[&>td]:border-b-0"
                >
                  {selection && (
                    <td className="py-3.5 pl-4 pr-1">
                      <span className="flex">{rowCheckbox(row)}</span>
                    </td>
                  )}
                  {columns.map((column, index) => {
                    const isFirst = !selection && index === 0;
                    const isLast = !rowActions && index === columns.length - 1;
                    return (
                      <td
                        key={column.key}
                        className={cn(
                          "py-3.5 px-3",
                          isFirst && "pl-4",
                          isLast && "pr-4",
                          column.align === "right" && "text-right",
                          column.className
                        )}
                      >
                        {column.cell(row)}
                      </td>
                    );
                  })}
                  {rowActions && (
                    <td className="w-12 whitespace-nowrap py-3.5 pl-1 pr-4 text-right">
                      <div className="flex items-center justify-end">{rowActions(row)}</div>
                    </td>
                  )}
                </tr>
              );
            })}
            {appendRow}
          </tbody>
        </table>
      </div>

      {mobileRow && (
        <ul className="divide-y divide-dashed divide-[#E4E4E7] md:hidden">
          {selection && selectedCount > 0 && (
            <li className="flex flex-wrap items-center gap-2 bg-[#FAFAFA] px-4 py-2.5">
              <span className="mr-auto text-xs font-medium text-[#09090B]">{selection.summary(selectedCount)}</span>
              <div className="flex items-center gap-2">{selection.actions}</div>
            </li>
          )}
          {displayedRows.map((row) => (
            <li key={getRowId(row)} className="flex items-start gap-3 px-4 py-3.5">
              {selection && <span className="flex pt-1">{rowCheckbox(row)}</span>}
              <div className="min-w-0 flex-1">{mobileRow(row)}</div>
              {rowActions && <div className="flex shrink-0 items-center">{rowActions(row)}</div>}
            </li>
          ))}
        </ul>
      )}

      {/* Thanh phân trang tích hợp chuẩn mực */}
      {pagination && (
        <AdminPaginationBar
          page={currentPage}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={pagination.onPageChange}
          pageSizeOptions={pagination.pageSizeOptions}
          onPageSizeChange={pagination.onPageSizeChange}
        />
      )}
    </section>
  );
}

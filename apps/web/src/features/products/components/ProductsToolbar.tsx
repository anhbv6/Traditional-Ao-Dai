'use client';

import { type ReactNode } from 'react';
import { ProductSearchInput } from './ProductSearchInput';

interface ProductsToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  /** Các thẻ đang lọc hiển thị bên trái thanh công cụ (trống thì hiện tổng số sản phẩm) */
  activeFiltersSlot?: ReactNode;
  /** Dòng đếm tổng số sản phẩm hiển thị khi chưa có bộ lọc nào bật */
  summaryText: string;
  /** Có ít nhất 1 bộ lọc / từ khóa đang bật hay không */
  hasActiveFilters: boolean;
  /** Nút mở bộ lọc (chỉ mobile / tablet) đặt cạnh ô tìm kiếm */
  filterSlot?: ReactNode;
  /** Điều khiển danh sách (sắp xếp + chọn số cột lưới) đặt bên phải */
  endSlot?: ReactNode;
}

/**
 * Thanh đầu cột sản phẩm (ghim dưới header, gióng thẳng hàng với ô tìm kiếm của cột lọc bên trái):
 * - Bên trái: danh sách các thẻ đang lọc (trống thì hiện tổng số sản phẩm).
 * - Bên phải: chỉ gồm Sắp xếp và chọn Lưới cột.
 * - Mobile / tablet: hàng tìm kiếm + nút Lọc, ngay dưới là các thẻ đang lọc (nếu có).
 */
export function ProductsToolbar({
  searchQuery,
  onSearchChange,
  activeFiltersSlot,
  summaryText,
  hasActiveFilters,
  filterSlot,
  endSlot,
}: ProductsToolbarProps) {
  return (
    <div className="sticky top-(--site-header-h) z-30 -mx-(--page-gutter) border-b border-[var(--border)] bg-[var(--bg-main)]/95 px-(--page-gutter) py-3 backdrop-blur-md lg:mx-0 lg:px-2 lg:pb-3.5 lg:pt-3">
      {/* Mobile / tablet: tìm kiếm + nút mở sheet Lọc */}
      <div className="flex items-center gap-3 lg:hidden">
        <ProductSearchInput value={searchQuery} onChange={onSearchChange} className="flex-1" />
        {filterSlot}
      </div>

      {/* Desktop: gióng thẳng hàng (min-h-10 + pt-3 pb-3.5) với ô tìm kiếm đầu cột lọc bên trái */}
      <div className="hidden min-h-10 items-center justify-between gap-6 lg:flex">
        <div className="min-w-0 flex-1">
          {hasActiveFilters ? (
            activeFiltersSlot
          ) : (
            <p className="text-sm text-[var(--text-light)]">{summaryText}</p>
          )}
        </div>
        {endSlot ? <div className="shrink-0">{endSlot}</div> : null}
      </div>

      {/* Mobile / tablet: hàng thẻ đang lọc tách thoáng bên dưới ô tìm kiếm */}
      {hasActiveFilters ? (
        <div className="mt-3 border-t border-[var(--border)]/60 pt-2.5 lg:hidden">{activeFiltersSlot}</div>
      ) : null}
    </div>
  );
}

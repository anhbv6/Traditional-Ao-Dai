"use client";

import React, { useMemo } from "react";
import { Trash2 } from "lucide-react";
import { InlineSelect } from "@/components/shared/InlineSelect";
import { cn } from "@/lib/utils";
import { type WishlistFilterKey, type WishlistSortKey } from "../types/wishlist.types";

const FILTER_KEYS: WishlistFilterKey[] = ["all", "ready", "custom", "sale"];

interface WishlistToolbarProps {
  totalCount: number;
  filterKey: WishlistFilterKey;
  filterCounts: Record<WishlistFilterKey, number>;
  onFilterChange: (key: WishlistFilterKey) => void;
  sortKey: WishlistSortKey;
  onSortChange: (key: WishlistSortKey) => void;
  onRequestClearAll: () => void;
  labels: {
    itemCount: string;
    filterLabel: string;
    filterOptions: Record<WishlistFilterKey, string>;
    sort: string;
    sortOptions: Record<WishlistSortKey, string>;
    clearAll: string;
  };
}

/**
 * Thanh công cụ trang Yêu thích:
 * - Trái: hiện bộ lọc nhanh (chỉ hiện khi danh sách có từ 2 nhóm trở lên để tránh thừa), ngược lại chỉ hiện tổng số thiết kế.
 * - Phải: sắp xếp bằng `InlineSelect` (đồng bộ Cửa hàng & Tin tức) + nút Xóa tất cả gọn (mở hộp thoại xác nhận).
 */
export function WishlistToolbar({
  totalCount,
  filterKey,
  filterCounts,
  onFilterChange,
  sortKey,
  onSortChange,
  onRequestClearAll,
  labels,
}: WishlistToolbarProps) {
  const sortOptions = useMemo(
    () => [
      { value: "recent" as const, label: labels.sortOptions.recent },
      { value: "priceAsc" as const, label: labels.sortOptions.priceAsc },
      { value: "priceDesc" as const, label: labels.sortOptions.priceDesc },
    ],
    [labels.sortOptions]
  );

  // Chỉ hiển thị các tab lọc có sản phẩm; chỉ bật dải lọc khi có ít nhất 2 nhóm khác nhau để phân tách
  const visibleFilters = FILTER_KEYS.filter((key) => {
    if (key === "all") return true;
    return filterCounts[key] > 0 && filterCounts[key] < totalCount;
  });
  const showFilterTabs = visibleFilters.length >= 2;

  return (
    <div className="flex flex-col gap-3 border-b border-(--border) pb-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center">
        {showFilterTabs ? (
          <div
            role="tablist"
            aria-label={labels.filterLabel}
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            {visibleFilters.map((key) => {
              const active = key === filterKey;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onFilterChange(key)}
                  className={cn(
                    "relative cursor-pointer pb-1 text-xs font-medium transition-colors duration-200 sm:text-[13px]",
                    active
                      ? "text-(--primary-ink) after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-(--primary-color)"
                      : "text-(--text-light) hover:text-(--text-main)"
                  )}
                >
                  <span>{labels.filterOptions[key]}</span>
                  <span className="ml-1.5 text-[11px] tabular-nums opacity-75">({filterCounts[key]})</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-(--text-light) sm:text-[13px]">{labels.itemCount}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        <InlineSelect<WishlistSortKey>
          label={labels.sort}
          options={sortOptions}
          value={sortKey}
          size="sm"
          align="end"
          onValueChange={onSortChange}
        />

        <span aria-hidden="true" className="h-4 w-px bg-(--border)" />

        <button
          type="button"
          onClick={onRequestClearAll}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-(--text-light) transition-colors hover:text-(--destructive)"
        >
          <Trash2 size={14} strokeWidth={1.6} />
          <span>{labels.clearAll}</span>
        </button>
      </div>
    </div>
  );
}

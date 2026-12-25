"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { AdminDataTable, type AdminTableColumn } from "@/features/admin/core/ui";
import { type AdminProductItem } from "../../types/products.types";
import {
  ProductCategoryCell,
  ProductIdentity,
  ProductRowActions,
  ProductSaleModeCell,
  ProductStatus,
  ProductStockCell,
  resolveCategoryName,
  resolveProductName,
} from "./ProductRowParts";

interface ProductsTableProps {
  products: AdminProductItem[];
  selectedIds: Set<string>;
  onSelectionChange: (ids: Set<string>) => void;
  /** Nút thao tác hàng loạt khi có dòng được chọn */
  bulkActions: ReactNode;
  disabled: boolean;
  empty: ReactNode;
  onToggleActive: (product: AdminProductItem) => void;
  onToggleCustomFit: (product: AdminProductItem) => void;
  onPreview: (product: AdminProductItem) => void;
}

/**
 * Bảng danh sách sản phẩm chuẩn AdminDataTable:
 * - Đồng bộ hoàn toàn font sans-serif `text-sm` cho dòng chính, `text-xs` cho dòng phụ (`font-mono` chỉ dùng cho mã SP).
 * - Mỗi cột giữ đúng 1 nhóm thông tin gọn gàng, không lặp lại cảnh báo tồn kho giữa cột Sản phẩm và cột Tồn kho.
 * - Cột số liệu (Giá bán, Tồn kho) căn phải theo chuẩn bảng dữ liệu.
 */
export function ProductsTable({
  products,
  selectedIds,
  onSelectionChange,
  bulkActions,
  disabled,
  empty,
  onToggleActive,
  onToggleCustomFit,
  onPreview,
}: ProductsTableProps) {
  const t = useTranslations("AdminPage.products");
  const locale = useLocale() as Locale;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const price = (product: AdminProductItem) => (product.basePrice > 0 ? formatVnd(product.basePrice, locale) : "—");

  const columns: AdminTableColumn<AdminProductItem>[] = [
    {
      key: "product",
      header: t("colProduct"),
      cell: (p) => <ProductIdentity product={p} />,
      className: "min-w-[260px]",
    },
    {
      key: "category",
      header: t("colCategory"),
      cell: (p) => <ProductCategoryCell product={p} />,
      className: "w-48 min-w-0",
    },
    {
      key: "saleMode",
      header: t("field.saleMode"),
      cell: (p) => <ProductSaleModeCell product={p} />,
      className: "w-36 min-w-0",
    },
    {
      key: "price",
      header: t("colPrice"),
      align: "right",
      className: "w-36 min-w-0",
      cell: (p) => (
        <span
          className={
            p.basePrice > 0
              ? "block truncate text-sm font-medium tabular-nums text-[#09090B]"
              : "block text-sm tabular-nums text-[#A1A1AA]"
          }
        >
          {price(p)}
        </span>
      ),
    },
    {
      key: "stock",
      header: t("colStock"),
      align: "right",
      className: "w-32 min-w-0",
      cell: (p) => <ProductStockCell product={p} />,
    },
    {
      key: "status",
      header: t("colStatus"),
      className: "w-32 min-w-0",
      cell: (p) => <ProductStatus isActive={p.isActive} />,
    },
  ];

  return (
    <AdminDataTable
      rows={products}
      columns={columns}
      getRowId={(p) => p.id}
      empty={empty}
      actionsLabel={t("colActions")}
      minWidth={840}
      selection={{
        selectedIds,
        onChange: onSelectionChange,
        selectAllLabel: t("selectAll"),
        rowLabel: (p) => t("selectProduct", { name: resolveProductName(p, locale) }),
        summary: (count) => t("selectedCount", { count }),
        actions: bulkActions,
      }}
      rowActions={(p) => (
        <ProductRowActions
          product={p}
          disabled={disabled}
          onToggleActive={onToggleActive}
          onToggleCustomFit={onToggleCustomFit}
          onPreview={onPreview}
        />
      )}
      mobileRow={(p) => (
        <div className="space-y-2 py-1">
          <div className="flex items-start justify-between gap-3">
            <ProductIdentity product={p} />
            <div className="shrink-0">
              <ProductStatus isActive={p.isActive} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pl-[52px] text-xs text-[#71717A]">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-[#27272A]">{resolveCategoryName(p, locale) || "—"}</span>
              <span>·</span>
              <ProductSaleModeCell product={p} inline />
            </div>
            <div className="flex items-center gap-3">
              <span className="font-medium tabular-nums text-[#09090B]">{price(p)}</span>
              <ProductStockCell product={p} inline />
            </div>
          </div>
        </div>
      )}
      pagination={{
        page,
        pageSize,
        onPageChange: setPage,
        pageSizeOptions: [10, 20, 50],
        onPageSizeChange: (size) => {
          setPageSize(size);
          setPage(1);
        },
      }}
    />
  );
}

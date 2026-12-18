"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Boxes, ClipboardCheck, ExternalLink, MoreHorizontal, PackagePlus, RotateCcw, ShoppingBag, TriangleAlert } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { PRODUCT_GROUPS, PRODUCT_GROUP_TRAITS, type ProductGroup } from "@repo/shared/sizing";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDataTable,
  AdminFilterSelect,
  AdminListPanel,
  AdminSegmentedControl,
  AdminStatusText,
  type AdminStatusTone,
  type AdminTableColumn,
} from "@/features/admin/core/ui";
import {
  type AdminSkuProduct,
  type AdminSkuStockData,
  type AdminSkuVariant,
  type SkuProductStatus,
  type SkuStockStatus,
  type StockAdjustReason,
} from "../../types/inventory.types";
import {
  PRODUCT_STATUS_ORDER,
  SKU_STATUS_ORDER,
  resolveProductStatus,
  resolveSkuStatus,
  sizeSummary,
  totalStock,
} from "../../utils/skuStock";
import { ColorDot, SizeStrip, SkuProductThumb, useSizeLabel } from "../shared/SkuParts";

const StockAdjustDialog = dynamic(() => import("../dialog/StockAdjustDialog").then((m) => m.StockAdjustDialog));

type View = "products" | "skus";
type StatusFilter = "ALL" | "ATTENTION" | "OUT" | "OK" | "INACTIVE";

const PRODUCT_TONE: Record<SkuProductStatus, AdminStatusTone> = {
  OK: "success",
  PARTIAL: "warning",
  OUT: "danger",
  INACTIVE: "neutral",
};
const SKU_TONE: Record<SkuStockStatus, AdminStatusTone> = { OK: "success", LOW: "warning", OUT: "danger" };

/** Một dòng ở chế độ xem theo SKU — SKU kèm sản phẩm chứa nó */
interface SkuRow {
  variant: AdminSkuVariant;
  product: AdminSkuProduct;
}

/**
 * Màn tồn kho SKU (hàng may sẵn — SKU may đo không giữ tồn nên không có ở đây).
 * Mặc định gom theo sản phẩm với dải size; chế độ "Theo SKU" để lọc theo từng mã biến thể.
 * Điều chỉnh tồn mở ma trận màu × size (StockAdjustDialog) — mọi lần lưu ghi AuditLog kèm lý do.
 */
export function SkuStockBoard({ data }: { data: AdminSkuStockData }) {
  const t = useTranslations("AdminPage.inventory");
  const tPage = useTranslations("AdminPage.pages.inventory");
  const tSizing = useTranslations("AdminPage.sizing");
  const locale = useLocale();
  const format = useFormatter();
  const router = useRouter();
  const sizeLabel = useSizeLabel();

  const [prevData, setPrevData] = useState(data);
  const [products, setProducts] = useState(data.products);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<"ALL" | ProductGroup>("ALL");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [view, setView] = useState<View>("products");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [adjusting, setAdjusting] = useState<{ productId: string; reason: StockAdjustReason } | null>(null);
  const [now, setNow] = useState(data.now);

  if (prevData !== data) {
    setPrevData(data);
    setProducts(data.products);
    setNow(data.now);
  }

  const nameOf = (product: AdminSkuProduct) => (locale === "en" && product.nameEn ? product.nameEn : product.name);
  const categoryOf = (product: AdminSkuProduct) =>
    locale === "en" && product.categoryNameEn ? product.categoryNameEn : product.categoryName;
  const unitOf = (product: AdminSkuProduct) => (PRODUCT_GROUP_TRAITS[product.group].sellUnit === "METER" ? "METER" : "PIECE");
  const relative = (iso: string) => format.relativeTime(new Date(iso), new Date(now));

  // ─── Lọc & sắp xếp ─────────────────────────────────────────────────────────
  const keyword = search.trim().toLowerCase();
  const inGroup = (product: AdminSkuProduct) => group === "ALL" || product.group === group;
  const matchesProduct = (product: AdminSkuProduct) =>
    [product.name, product.nameEn ?? "", product.code].some((value) => value.toLowerCase().includes(keyword));
  const matchesVariant = (variant: AdminSkuVariant) =>
    [variant.sku, variant.colorName ?? "", variant.size].some((value) => value.toLowerCase().includes(keyword));

  const productRows = products
    .filter((product) => inGroup(product))
    .filter((product) => !keyword || matchesProduct(product) || product.variants.some(matchesVariant))
    .filter((product) => {
      const s = resolveProductStatus(product);
      if (status === "ALL") return true;
      if (status === "ATTENTION") return s === "PARTIAL" || s === "OUT";
      return s === status;
    })
    .sort((a, b) => PRODUCT_STATUS_ORDER[resolveProductStatus(a)] - PRODUCT_STATUS_ORDER[resolveProductStatus(b)]);

  const skuRows: SkuRow[] = products
    .filter((product) => inGroup(product))
    .flatMap((product) => product.variants.map((variant) => ({ variant, product })))
    .filter(({ variant, product }) => !keyword || matchesVariant(variant) || matchesProduct(product))
    .filter(({ variant, product }) => {
      if (status === "INACTIVE") return !product.isActive;
      if (!product.isActive) return status === "ALL";
      const s = resolveSkuStatus(variant.stock);
      if (status === "ALL") return true;
      if (status === "ATTENTION") return s !== "OK";
      return s === status;
    })
    .sort(
      (a, b) =>
        SKU_STATUS_ORDER[resolveSkuStatus(a.variant.stock)] - SKU_STATUS_ORDER[resolveSkuStatus(b.variant.stock)] ||
        a.variant.stock - b.variant.stock
    );

  const groupsInUse = PRODUCT_GROUPS.filter((value) => products.some((product) => product.group === value));

  // ─── Thao tác ──────────────────────────────────────────────────────────────
  const adjustingProduct = adjusting ? products.find((product) => product.id === adjusting.productId) : undefined;

  const handleSaved = (updated: { id: string; stock: number; updatedAt: string }[]) => {
    const byId = new Map(updated.map((item) => [item.id, item]));
    setProducts((prev) =>
      prev.map((product) => ({
        ...product,
        variants: product.variants.map((variant) => {
          const next = byId.get(variant.id);
          return next ? { ...variant, stock: next.stock, updatedAt: next.updatedAt } : variant;
        }),
      }))
    );
    if (updated[0]) setNow(updated[0].updatedAt);
    setAdjusting(null);
    router.refresh();
  };

  const menuItems = (product: AdminSkuProduct): AppMenuEntry[] => [
    { key: "received", label: t("menu.received"), icon: PackagePlus, onSelect: () => setAdjusting({ productId: product.id, reason: "RECEIVED" }) },
    { key: "sold", label: t("menu.sold"), icon: ShoppingBag, onSelect: () => setAdjusting({ productId: product.id, reason: "SOLD_IN_STORE" }) },
    { key: "returned", label: t("menu.returned"), icon: RotateCcw, onSelect: () => setAdjusting({ productId: product.id, reason: "RETURNED" }) },
    { key: "damaged", label: t("menu.damaged"), icon: TriangleAlert, onSelect: () => setAdjusting({ productId: product.id, reason: "DAMAGED" }) },
    { key: "stocktake", label: t("menu.stocktake"), icon: ClipboardCheck, onSelect: () => setAdjusting({ productId: product.id, reason: "STOCKTAKE" }) },
    { type: "separator", key: "sep" },
    { key: "product", label: t("menu.openProduct"), icon: ExternalLink, href: `/admin/products/${product.id}` },
  ];

  const rowMenu = (product: AdminSkuProduct, label: string) => (
    <AppMenu
      tone="admin"
      width={232}
      align="end"
      sideOffset={4}
      items={menuItems(product)}
      trigger={
        <button type="button" aria-label={t("menu.label", { name: label })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
          <MoreHorizontal size={18} />
        </button>
      }
    />
  );

  // ─── Ô bảng: theo sản phẩm ─────────────────────────────────────────────────
  const productCell = (product: AdminSkuProduct) => (
    <div className="flex min-w-0 items-center gap-3">
      <SkuProductThumb image={product.image} className={cn(!product.isActive && "opacity-40")} />
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => setAdjusting({ productId: product.id, reason: "RECEIVED" })}
          className="max-w-full cursor-pointer truncate text-left font-medium text-[#09090B] hover:underline"
        >
          {nameOf(product)}
        </button>
        <p className="mt-0.5 truncate text-xs text-[#71717A]">
          <span className="font-mono text-2xs">{product.code}</span> · {categoryOf(product)}
          {group === "ALL" && ` · ${tSizing(`group.${product.group}`)}`}
        </p>
      </div>
    </div>
  );

  const totalCell = (product: AdminSkuProduct) => (
    <span className="whitespace-nowrap">
      <span className={cn("font-mono font-semibold tabular-nums", product.isActive ? "text-[#09090B]" : "text-[#71717A]")}>
        {format.number(totalStock(product))}
      </span>
      <span className="ml-1 text-xs text-[#71717A]">{t(`unit.${unitOf(product)}`)}</span>
      <span className="mt-0.5 block text-2xs text-[#71717A]">
        {t("stockBreakdown", { held: product.variants.reduce((sum, variant) => sum + variant.reservedStock, 0), physical: product.variants.reduce((sum, variant) => sum + variant.stock + variant.reservedStock, 0) })}
      </span>
    </span>
  );

  const productStatus = (product: AdminSkuProduct) => {
    const s = resolveProductStatus(product);
    return <AdminStatusText tone={PRODUCT_TONE[s]}>{t(`productStatus.${s}`)}</AdminStatusText>;
  };

  const productColumns: AdminTableColumn<AdminSkuProduct>[] = [
    { key: "product", header: t("column.product"), className: "w-[34%]", cell: productCell },
    {
      key: "sizes",
      header: t("column.sizes"),
      cell: (product) => <SizeStrip sizes={sizeSummary(product, data.sizeOrder)} muted={!product.isActive} />,
    },
    { key: "total", header: t("column.total"), align: "right", className: "w-24", cell: totalCell },
    { key: "status", header: t("column.status"), className: "w-[150px] whitespace-nowrap", cell: productStatus },
  ];

  // ─── Ô bảng: theo SKU ──────────────────────────────────────────────────────
  const skuCell = ({ variant, product }: SkuRow) => (
    <div className="flex min-w-0 items-center gap-3">
      <SkuProductThumb image={product.image} className={cn(!product.isActive && "opacity-40")} />
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => setAdjusting({ productId: product.id, reason: "RECEIVED" })}
          className="max-w-full cursor-pointer truncate text-left font-mono text-sm font-medium text-[#09090B] hover:underline"
        >
          {variant.sku}
        </button>
        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-[#71717A]">
          <ColorDot hex={variant.hex} />
          <span className="truncate">
            {[variant.colorName, sizeLabel(variant.size)].filter(Boolean).join(" · ")} · {nameOf(product)}
          </span>
        </p>
      </div>
    </div>
  );

  const skuStock = ({ variant, product }: SkuRow) => {
    const s = resolveSkuStatus(variant.stock);
    return (
      <span className="whitespace-nowrap">
        <span
          className={cn(
            "font-mono font-semibold tabular-nums",
            !product.isActive
              ? "text-[#71717A]"
              : s === "OUT"
                ? "text-rose-600"
                : s === "LOW"
                  ? "text-amber-700"
                  : "text-[#09090B]"
          )}
        >
          {format.number(variant.stock)}
        </span>
        <span className="ml-1 text-xs text-[#71717A]">{t(`unit.${unitOf(product)}`)}</span>
        <span className="mt-0.5 block text-2xs text-[#71717A]">{t("stockBreakdown", { held: variant.reservedStock, physical: variant.stock + variant.reservedStock })}</span>
      </span>
    );
  };

  const skuStatus = ({ variant, product }: SkuRow) =>
    product.isActive ? (
      <AdminStatusText tone={SKU_TONE[resolveSkuStatus(variant.stock)]}>{t(`skuStatus.${resolveSkuStatus(variant.stock)}`)}</AdminStatusText>
    ) : (
      <AdminStatusText tone="neutral">{t("productStatus.INACTIVE")}</AdminStatusText>
    );

  const skuColumns: AdminTableColumn<SkuRow>[] = [
    { key: "sku", header: t("column.sku"), cell: skuCell },
    { key: "stock", header: t("column.stock"), align: "right", className: "w-28", cell: skuStock },
    { key: "status", header: t("column.status"), className: "w-[150px] whitespace-nowrap", cell: skuStatus },
  ];

  const emptyText = products.length === 0 ? t("empty") : t("noResults");
  const activeCount = view === "products" ? productRows.length : skuRows.length;
  const totalPages = Math.max(1, Math.ceil(activeCount / pageSize));
  const safePage = Math.min(page, totalPages);

  const tablePagination = {
    page: safePage,
    pageSize,
    onPageChange: setPage,
    pageSizeOptions: [10, 20, 50],
    onPageSizeChange: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
  };

  return (
    <>
      <AdminListPanel
        icon={Boxes}
        title={tPage("title")}
        description={tPage("description")}
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: t("searchPlaceholder"),
        }}
        filters={
          <>
            <AdminFilterSelect
              label={t("filter.status")}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
              options={(["ALL", "ATTENTION", "OUT", "OK", "INACTIVE"] as const).map((value) => ({
                value,
                label: value === "ALL" ? t("filter.all") : t(`filter.statusOption.${value}`),
              }))}
              className="w-full sm:w-48"
            />
            <AdminFilterSelect
              label={t("filter.group")}
              value={group}
              onChange={(value) => {
                setGroup(value);
                setPage(1);
              }}
              options={[
                { value: "ALL" as const, label: t("filter.all") },
                ...groupsInUse.map((value) => ({ value, label: tSizing(`group.${value}`) })),
              ]}
              className="w-full sm:w-52"
            />
          </>
        }
      />

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[#71717A]">
          {view === "products"
            ? t("summaryProducts", { count: productRows.length })
            : t("summarySkus", { count: skuRows.length })}
        </p>
        <AdminSegmentedControl
          value={view}
          onChange={(nextView) => {
            setView(nextView);
            setPage(1);
          }}
          options={[
            { value: "products", label: t("view.products") },
            { value: "skus", label: t("view.skus") },
          ]}
        />
      </div>

      {view === "products" ? (
        <AdminDataTable
          rows={productRows}
          columns={productColumns}
          getRowId={(product) => product.id}
          rowActions={(product) => rowMenu(product, nameOf(product))}
          actionsLabel={t("column.actions")}
          minWidth={680}
          empty={emptyText}
          pagination={tablePagination}
          mobileRow={(product) => (
            <div className="space-y-3">
              {productCell(product)}
              <SizeStrip sizes={sizeSummary(product, data.sizeOrder)} muted={!product.isActive} />
              <div className="flex items-center justify-between gap-3 text-xs">
                {productStatus(product)}
                {totalCell(product)}
              </div>
            </div>
          )}
        />
      ) : (
        <AdminDataTable
          rows={skuRows}
          columns={skuColumns}
          getRowId={({ variant }) => variant.id}
          rowActions={({ product, variant }) => rowMenu(product, variant.sku)}
          actionsLabel={t("column.actions")}
          minWidth={560}
          empty={emptyText}
          pagination={tablePagination}
          mobileRow={(row) => (
            <div className="space-y-3">
              {skuCell(row)}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                {skuStatus(row)}
                <span className="text-[#71717A]">
                  {skuStock(row)} · {relative(row.variant.updatedAt)}
                </span>
              </div>
            </div>
          )}
        />
      )}

      {adjusting && adjustingProduct && (
        <StockAdjustDialog
          key={`${adjusting.productId}-${adjusting.reason}`}
          product={adjustingProduct}
          sizeOrder={data.sizeOrder}
          initialReason={adjusting.reason}
          onOpenChange={(open) => !open && setAdjusting(null)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

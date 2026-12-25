"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Shirt } from "lucide-react";
import { useNotify } from "@/hooks/useNotify";
import {
  AdminButton,
  AdminConfirmActionDialog,
  AdminFilterSelect,
  AdminListPanel,
  AdminSecondaryButton,
} from "@/features/admin/core/ui";
import { type AdminProductCategory, type AdminProductItem } from "../../types/products.types";
import {
  bulkSetProductsActiveAction,
  toggleProductActiveAction,
  toggleProductCustomFitAction,
} from "../../actions/products.actions";
import { matchesStatusTab, PRODUCT_STATUS_TABS, type ProductStatusTab } from "../../utils/products.utils";
import { SALE_MODES, type SaleMode } from "../../utils/saleModes";
import { ProductsTable } from "./ProductsTable";

const CreateProductDialog = dynamic(() => import("../dialog/CreateProductDialog").then((m) => m.CreateProductDialog));
const ProductDetailPreviewDialog = dynamic(() =>
  import("../dialog/ProductDetailPreviewDialog").then((m) => m.ProductDetailPreviewDialog)
);

interface ProductsListProps {
  initialProducts: AdminProductItem[];
  categories: AdminProductCategory[];
}

/**
 * Màn danh sách sản phẩm: lọc theo trạng thái, loại sản phẩm (gồm cả loại con khi chọn nhóm gốc) và hình thức bán;
 * thêm mới qua dialog rồi sang màn chi tiết
 */
export function ProductsList({ initialProducts, categories }: ProductsListProps) {
  const t = useTranslations("AdminPage.products");
  const tPage = useTranslations("AdminPage.pages.products");
  const notify = useNotify();
  const [products, setProducts] = useState(initialProducts);
  const [isCreating, setIsCreating] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<AdminProductItem | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusTab, setStatusTab] = useState<ProductStatusTab>("ALL");
  const [categoryId, setCategoryId] = useState("");
  const [saleMode, setSaleMode] = useState<"" | SaleMode>("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmAction, setConfirmAction] = useState<
    | { kind: "active"; product: AdminProductItem }
    | { kind: "customFit"; product: AdminProductItem }
    | { kind: "bulkActive"; isActive: boolean; count: number }
    | null
  >(null);
  const [isPending, startTransition] = useTransition();

  // Chọn nhóm gốc thì gồm cả các loại con bên dưới (nhãn loại con dạng "Gốc › Con")
  const selectedCategory = categories.find((c) => c.id === categoryId);
  const categoryIds = selectedCategory
    ? new Set(
        categories
          .filter((c) => c.id === categoryId || c.label.startsWith(`${selectedCategory.label} › `))
          .map((c) => c.id)
      )
    : null;

  const keyword = searchTerm.trim().toLowerCase();
  const filtered = products.filter(
    (p) =>
      (!keyword ||
        `${p.name} ${p.nameEn ?? ""} ${p.code} ${p.materialName ?? ""} ${p.materialNameEn ?? ""} ${p.categoryName ?? ""} ${p.categoryNameEn ?? ""}`
          .toLowerCase()
          .includes(keyword)) &&
      matchesStatusTab(p, statusTab) &&
      (!categoryIds || categoryIds.has(p.categoryId)) &&
      (!saleMode || p.saleMode === saleMode)
  );

  // Chỉ tính dòng đang hiển thị: sản phẩm đã bị lọc mất không được đổi ngầm khi bấm thao tác hàng loạt
  const selectedProducts = filtered.filter((p) => selectedIds.has(p.id));

  const replaceProduct = (saved: AdminProductItem | null) => {
    if (saved) setProducts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
  };

  const executeToggleActive = ({ id, isActive }: AdminProductItem) =>
    startTransition(async () => {
      const res = await toggleProductActiveAction(id, !isActive);
      if (!res.success) {
        notify.error(res.error, "PRODUCT_UPDATE_FAILED");
        return;
      }
      replaceProduct(res.data);
      setConfirmAction(null);
      notify.success(!isActive ? t("statusChanged.activated") : t("statusChanged.hidden"));
    });

  const handleToggleActive = (product: AdminProductItem) => {
    setConfirmAction({ kind: "active", product });
  };

  const executeToggleCustomFit = ({ id, isCustomFit }: AdminProductItem) =>
    startTransition(async () => {
      const res = await toggleProductCustomFitAction(id, !isCustomFit);
      if (!res.success) {
        notify.error(res.error, "PRODUCT_UPDATE_FAILED");
        return;
      }
      replaceProduct(res.data);
      setConfirmAction(null);
      notify.success(t("updateSuccess"));
    });

  const handleToggleCustomFit = (product: AdminProductItem) => {
    setConfirmAction({ kind: "customFit", product });
  };

  const executeBulkActive = (isActive: boolean) => {
    const productIds = selectedProducts.map((p) => p.id);
    startTransition(async () => {
      const res = await bulkSetProductsActiveAction({ productIds, isActive });
      if (!res.success) {
        notify.error(res.error, "PRODUCT_UPDATE_FAILED");
        return;
      }
      setProducts((prev) => prev.map((p) => (productIds.includes(p.id) ? { ...p, isActive } : p)));
      setSelectedIds(new Set());
      setConfirmAction(null);
      notify.success(isActive ? t("statusChanged.activated") : t("statusChanged.hidden"));
    });
  };

  const handleBulkActive = (isActive: boolean) => {
    if (selectedProducts.length === 0) return;
    setConfirmAction({ kind: "bulkActive", isActive, count: selectedProducts.length });
  };

  return (
    <>
      <AdminListPanel
        icon={Shirt}
        title={tPage("title")}
        description={tPage("description")}
        search={{ value: searchTerm, onChange: setSearchTerm, placeholder: t("searchPlaceholder") }}
        actions={<AdminButton variant="primary" onClick={() => setIsCreating(true)}>{t("add")}</AdminButton>}
        filters={
          <>
            <AdminFilterSelect
              label={t("colStatus")}
              value={statusTab}
              onChange={setStatusTab}
              options={PRODUCT_STATUS_TABS.map((tab) => ({
                value: tab,
                label: t(`tabs.${tab}`),
              }))}
              className="w-full sm:w-52"
            />
            <AdminFilterSelect
              label={t("colCategory")}
              value={categoryId}
              onChange={setCategoryId}
              options={[
                { value: "", label: t("allCategories") },
                ...categories.map((c) => ({ value: c.id, label: c.label })),
              ]}
              className="w-full sm:w-64"
            />
            <AdminFilterSelect
              label={t("field.saleMode")}
              value={saleMode}
              onChange={setSaleMode}
              options={[
                { value: "" as const, label: t("allModes") },
                ...SALE_MODES.map((mode) => ({ value: mode, label: t(`mode.${mode}.label`) })),
              ]}
              className="w-full sm:w-56"
            />
          </>
        }
      />

      <ProductsTable
        products={filtered}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        disabled={isPending}
        empty={products.length === 0 ? t("empty") : t("noResults")}
        onToggleActive={handleToggleActive}
        onToggleCustomFit={handleToggleCustomFit}
        onPreview={setPreviewProduct}
        bulkActions={
          <>
            <AdminSecondaryButton disabled={isPending} onClick={() => handleBulkActive(true)}>
              {t("showProduct")}
            </AdminSecondaryButton>
            <AdminSecondaryButton disabled={isPending} onClick={() => handleBulkActive(false)}>
              {t("hideProduct")}
            </AdminSecondaryButton>
            <AdminSecondaryButton disabled={isPending} onClick={() => setSelectedIds(new Set())}>
              {t("clearSelection")}
            </AdminSecondaryButton>
          </>
        }
      />

      {isCreating && <CreateProductDialog categories={categories} onOpenChange={setIsCreating} />}
      {previewProduct && (
        <ProductDetailPreviewDialog
          open={Boolean(previewProduct)}
          onOpenChange={(open) => !open && setPreviewProduct(null)}
          product={previewProduct}
        />
      )}

      {confirmAction && (
        <AdminConfirmActionDialog
          open
          onOpenChange={(open) => {
            if (!open) setConfirmAction(null);
          }}
          pending={isPending}
          tone={
            confirmAction.kind === "active"
              ? confirmAction.product.isActive
                ? "danger"
                : "default"
              : confirmAction.kind === "customFit"
                ? confirmAction.product.isCustomFit
                  ? "danger"
                  : "default"
                : confirmAction.isActive
                  ? "default"
                  : "danger"
          }
          title={
            confirmAction.kind === "active"
              ? confirmAction.product.isActive
                ? t("confirm.hideTitle")
                : t("confirm.showTitle")
              : confirmAction.kind === "customFit"
                ? confirmAction.product.isCustomFit
                  ? t("confirm.disableCustomFitTitle", { name: confirmAction.product.name })
                  : t("confirm.enableCustomFitTitle", { name: confirmAction.product.name })
                : confirmAction.isActive
                  ? t("confirm.bulkShowTitle", { count: confirmAction.count })
                  : t("confirm.bulkHideTitle", { count: confirmAction.count })
          }
          description={
            confirmAction.kind === "active"
              ? confirmAction.product.isActive
                ? t("confirm.hideDesc", { name: confirmAction.product.name })
                : t("confirm.showDesc", { name: confirmAction.product.name })
              : confirmAction.kind === "customFit"
                ? confirmAction.product.isCustomFit
                  ? t("confirm.disableCustomFitDesc")
                  : t("confirm.enableCustomFitDesc")
                : confirmAction.isActive
                  ? t("confirm.bulkShowDesc")
                  : t("confirm.bulkHideDesc")
          }
          cancelLabel={t("confirm.cancel")}
          confirmLabel={
            confirmAction.kind === "active"
              ? confirmAction.product.isActive
                ? t("hideProduct")
                : t("showProduct")
              : confirmAction.kind === "customFit"
                ? confirmAction.product.isCustomFit
                  ? t("disableCustomFit")
                  : t("enableCustomFit")
                : confirmAction.isActive
                  ? t("showProduct")
                  : t("hideProduct")
          }
          onConfirm={() => {
            if (confirmAction.kind === "active") executeToggleActive(confirmAction.product);
            else if (confirmAction.kind === "customFit") executeToggleCustomFit(confirmAction.product);
            else executeBulkActive(confirmAction.isActive);
          }}
        />
      )}
    </>
  );
}

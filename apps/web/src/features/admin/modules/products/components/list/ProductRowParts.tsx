"use client";

import { Eye, EyeOff, MoreHorizontal, Pencil, Scissors, Shirt, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AppMenu } from "@/components/shared/AppMenu";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_ROW_ICON_BUTTON_CLASS, AdminStatusText } from "@/features/admin/core/ui";
import { type AdminProductItem } from "../../types/products.types";
import { groupAllowsCustom } from "../../utils/saleModes";

/** Lấy tên sản phẩm theo ngôn ngữ hiện hành của trang quản trị */
export function resolveProductName(product: AdminProductItem, locale: string): string {
  if (locale === "vi") {
    return product.name || product.nameEn || "";
  }
  return product.nameEn || product.name || "";
}

export function resolveCategoryName(product: AdminProductItem, locale: string): string {
  if (locale === "vi") {
    return product.categoryName || product.categoryNameEn || "";
  }
  return product.categoryNameEn || product.categoryName || "";
}

export function resolveMaterialName(product: AdminProductItem, locale: string): string {
  if (locale === "vi") {
    return product.materialName || product.materialNameEn || "";
  }
  return product.materialNameEn || product.materialName || "";
}

/** Ảnh đại diện 3:4 — chuẩn dáng áo dài */
export function ProductThumb({ product, className }: { product: AdminProductItem; className?: string }) {
  const image = product.images?.[0];

  return (
    <span
      className={cn(
        "relative grid aspect-[3/4] w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-[#E4E4E7]/80 bg-[#F4F4F5] shadow-2xs transition-transform group-hover/thumb:scale-105",
        className
      )}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh từ URL tùy ý (blob xem trước / Cloudinary do admin nhập)
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <Shirt size={15} className="text-[#A1A1AA]" aria-hidden />
      )}
    </span>
  );
}

/** Trạng thái hiển thị (Đang bán / Tạm ẩn) — gọn 1 dòng tự nhiên */
export function ProductStatus({ isActive }: { isActive: boolean }) {
  const t = useTranslations("AdminPage.products");

  return (
    <AdminStatusText tone={isActive ? "success" : "neutral"}>
      {isActive ? t("active") : t("hidden")}
    </AdminStatusText>
  );
}

/** Cột Sản phẩm: Ảnh + Tên (kèm ★ nổi bật nếu có) + Mã sản phẩm — tách sạch thông tin tồn/SKU sang cột Tồn kho */
export function ProductIdentity({ product }: { product: AdminProductItem }) {
  const t = useTranslations("AdminPage.products");
  const locale = useLocale();
  const displayName = resolveProductName(product, locale);

  return (
    <div className="group/item flex min-w-0 items-center gap-3">
      <Link href={`/admin/products/${product.id}`} className="group/thumb shrink-0">
        <ProductThumb product={product} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <Link
            href={`/admin/products/${product.id}`}
            className="block truncate text-sm font-medium text-[#09090B] transition-colors hover:underline"
            title={displayName}
          >
            {displayName}
          </Link>
          {product.isFeatured && (
            <Star
              size={12}
              className="shrink-0 fill-[#18181B] text-[#18181B]"
              aria-label={t("field.isFeatured")}
            />
          )}
        </div>
        <p className="mt-0.5 truncate font-mono text-xs text-[#71717A]">{product.code}</p>
      </div>
    </div>
  );
}

/** Cột Loại sản phẩm: Tên loại + Chất liệu vải (nếu có) */
export function ProductCategoryCell({ product }: { product: AdminProductItem }) {
  const locale = useLocale();
  const categoryName = resolveCategoryName(product, locale);
  const materialName = resolveMaterialName(product, locale);

  return (
    <div className="min-w-0">
      <p className="truncate text-sm text-[#27272A]" title={categoryName || undefined}>
        {categoryName || "—"}
      </p>
      {materialName && (
        <p className="mt-0.5 truncate text-xs text-[#71717A]" title={materialName}>
          {materialName}
        </p>
      )}
    </div>
  );
}

/** Cột Hình thức bán: đồng bộ text-sm, dòng phụ chỉ hiện khi nhận thêm may đo */
export function ProductSaleModeCell({ product, inline = false }: { product: AdminProductItem; inline?: boolean }) {
  const t = useTranslations("AdminPage.products");
  const modeLabel = t(`mode.${product.saleMode}.label`);
  const canCustomFit = product.saleMode !== "CUSTOM" && product.isCustomFit;

  if (inline) {
    return (
      <span className="text-xs text-[#71717A]">
        {modeLabel}
        {canCustomFit && ` · ${t("mode.acceptsCustom")}`}
      </span>
    );
  }

  return (
    <div className="min-w-0">
      <p className="truncate text-sm text-[#27272A]" title={modeLabel}>
        {modeLabel}
      </p>
      {canCustomFit && <p className="mt-0.5 truncate text-xs text-[#71717A]">{t("mode.acceptsCustom")}</p>}
    </div>
  );
}

/** Cột Tồn kho (căn phải, đồng bộ font sans-serif text-sm tabular-nums): gom toàn bộ tồn & trạng thái SKU về 1 chỗ */
export function ProductStockCell({ product, inline = false }: { product: AdminProductItem; inline?: boolean }) {
  const t = useTranslations("AdminPage.products");
  const isOutOfStock = product.totalStock === 0 && product.variantsCount > 0;
  const isLowStock = product.lowStockVariants > 0 && product.totalStock > 0;
  const isNoSku = product.variantsCount === 0;

  if (product.saleMode === "CUSTOM") {
    return <span className={cn("tabular-nums text-[#A1A1AA]", inline ? "text-xs" : "text-sm")}>—</span>;
  }

  if (inline) {
    return (
      <span
        className={cn(
          "text-xs font-medium tabular-nums text-[#09090B]",
          isOutOfStock && "text-rose-600"
        )}
      >
        {product.totalStock} · {t("skuCount", { count: product.variantsCount })}
      </span>
    );
  }

  return (
    <div className="min-w-0">
      <p
        className={cn(
          "truncate text-sm font-medium tabular-nums text-[#09090B]",
          isOutOfStock && "text-rose-600"
        )}
      >
        {product.totalStock}
      </p>
      <p className="mt-0.5 truncate text-xs text-[#71717A]">
        {isOutOfStock ? (
          <span className="font-medium text-rose-600">{t("outOfStock")}</span>
        ) : isNoSku ? (
          <span className="text-amber-700">{t("noSku")}</span>
        ) : isLowStock ? (
          <span className="text-amber-700">{t("lowStockSku", { count: product.lowStockVariants })}</span>
        ) : (
          <span>{t("skuCount", { count: product.variantsCount })}</span>
        )}
      </p>
    </div>
  );
}

interface ProductRowActionsProps {
  product: AdminProductItem;
  disabled: boolean;
  onToggleActive: (product: AdminProductItem) => void;
  onToggleCustomFit: (product: AdminProductItem) => void;
  onPreview?: (product: AdminProductItem) => void;
}

/** Menu ⋯ của một dòng: xem nhanh, sửa sản phẩm, ẩn / mở bán, bật / tắt nhận may đo */
export function ProductRowActions({
  product,
  disabled,
  onToggleActive,
  onToggleCustomFit,
  onPreview,
}: ProductRowActionsProps) {
  const t = useTranslations("AdminPage.products");
  const canToggleCustomFit = product.saleMode !== "CUSTOM" && groupAllowsCustom(product.categoryGroup);
  const visibilityLabel = product.isActive ? t("hideProduct") : t("showProduct");
  const VisibilityIcon = product.isActive ? EyeOff : Eye;

  return (
    <AppMenu
      tone="admin"
      width={210}
      align="end"
      sideOffset={4}
      items={[
        ...(onPreview
          ? [
              {
                key: "preview",
                label: t("viewDetail"),
                icon: Eye,
                disabled,
                onSelect: () => onPreview(product),
              },
            ]
          : []),
        { key: "edit", label: t("edit"), icon: Pencil, href: `/admin/products/${product.id}` },
        { type: "separator", key: "sep" },
        {
          key: "visibility",
          label: visibilityLabel,
          icon: VisibilityIcon,
          disabled,
          onSelect: () => onToggleActive(product),
        },
        ...(canToggleCustomFit
          ? [
              {
                key: "customFit",
                label: product.isCustomFit ? t("disableCustomFit") : t("enableCustomFit"),
                icon: Scissors,
                disabled,
                onSelect: () => onToggleCustomFit(product),
              },
            ]
          : []),
      ]}
      trigger={
        <button
          type="button"
          aria-label={t("rowActions", { name: product.name })}
          className={ADMIN_ROW_ICON_BUTTON_CLASS}
        >
          <MoreHorizontal size={18} />
        </button>
      }
    />
  );
}

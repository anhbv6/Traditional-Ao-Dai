"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { type Locale } from "@repo/shared";
import { type CatalogProduct } from "@repo/shared/catalog";
import { useWishlistHydrated, useWishlistStore } from "../store/wishlistStore";
import { useWishlistUndo } from "./useWishlistUndo";
import {
  type ResolvedWishlistItem,
  type WishlistFilterKey,
  type WishlistSortKey,
} from "../types/wishlist.types";

const sorters: Record<WishlistSortKey, (a: ResolvedWishlistItem, b: ResolvedWishlistItem) => number> = {
  recent: (a, b) => b.addedAt - a.addedAt,
  priceAsc: (a, b) => a.price - b.price || b.addedAt - a.addedAt,
  priceDesc: (a, b) => b.price - a.price || b.addedAt - a.addedAt,
};

interface UseWishlistOptions {
  /** Catalog công khai tải từ server để làm mới giá, khuyến mãi, biến thể và tình trạng còn hàng */
  catalogProducts?: CatalogProduct[] | null;
}

/**
 * Quản lý trạng thái hiển thị trang Danh sách yêu thích:
 * - Tự đối chiếu bản chụp localStorage với catalog mới nhất từ API (khi có).
 * - Hỗ trợ lọc theo hình thức mua / khuyến mãi và sắp xếp tức thì.
 */
export function useWishlist({ catalogProducts = null }: UseWishlistOptions = {}) {
  const t = useTranslations("WishlistPage");
  const locale = useLocale() as Locale;
  const isLoaded = useWishlistHydrated();
  const rawItems = useWishlistStore((state) => state.items);

  const [sortKey, setSortKey] = useState<WishlistSortKey>("recent");
  const [filterKey, setFilterKey] = useState<WishlistFilterKey>("all");
  const { toggleWithUndo, clearWithUndo } = useWishlistUndo();

  const catalogBySlug = useMemo(() => {
    if (!catalogProducts) return null;
    return new Map(catalogProducts.map((product) => [product.slug, product]));
  }, [catalogProducts]);

  const resolvedItems = useMemo<ResolvedWishlistItem[]>(() => {
    return rawItems.map((item) => {
      if (!catalogBySlug) {
        return {
          ...item,
          colorSwatches: [],
          sizes: [],
          available: true,
          isUnavailable: false,
          chooseVariant: true,
        };
      }

      const live = catalogBySlug.get(item.slug);
      if (!live) {
        return {
          ...item,
          colorSwatches: [],
          sizes: [],
          available: false,
          isUnavailable: true,
          chooseVariant: true,
        };
      }

      const colorSwatches = live.colors.map(({ name, hex, images }) => ({
        name,
        hex,
        imageSrc: images[0],
      }));
      const purchaseType = live.saleMode === "CUSTOM" ? "custom" : "ready";
      const hasMultipleVariants = colorSwatches.length > 1 || live.sizes.length > 1;

      return {
        ...item,
        name: live.name[locale] || item.name,
        image: live.images[0] || item.image,
        hoverImage: live.images[1] || undefined,
        price: live.price,
        originalPrice: live.originalPrice,
        subline: live.material[locale] || live.category[locale] || item.subline,
        purchaseType,
        colorSwatches,
        sizes: live.sizes,
        available: live.available,
        isUnavailable: false,
        chooseVariant: hasMultipleVariants || !live.available,
      };
    });
  }, [rawItems, catalogBySlug, locale]);

  const filterCounts = useMemo<Record<WishlistFilterKey, number>>(() => {
    let ready = 0;
    let custom = 0;
    let sale = 0;
    for (const item of resolvedItems) {
      if (item.isUnavailable) continue;
      if (item.purchaseType === "custom") custom += 1;
      else ready += 1;
      if (item.originalPrice && item.originalPrice > item.price) sale += 1;
    }
    return {
      all: resolvedItems.length,
      ready,
      custom,
      sale,
    };
  }, [resolvedItems]);

  // Nếu nhóm đang lọc không còn sản phẩm (ví dụ sau khi bỏ tim), tự rơi về "all" ngay trong render
  const activeFilter: WishlistFilterKey = filterKey !== "all" && filterCounts[filterKey] === 0 ? "all" : filterKey;

  const items = useMemo(() => {
    const filtered = resolvedItems.filter((item) => {
      if (activeFilter === "ready") return !item.isUnavailable && item.purchaseType === "ready";
      if (activeFilter === "custom") return !item.isUnavailable && item.purchaseType === "custom";
      if (activeFilter === "sale") {
        return !item.isUnavailable && Boolean(item.originalPrice && item.originalPrice > item.price);
      }
      return true;
    });

    // Đẩy sản phẩm đã ngừng kinh doanh xuống cuối để các mẫu còn mở bán lên đầu
    return [...filtered].sort((a, b) => {
      if (a.isUnavailable !== b.isUnavailable) return a.isUnavailable ? 1 : -1;
      return sorters[sortKey](a, b);
    });
  }, [resolvedItems, activeFilter, sortKey]);

  return {
    t,
    locale,
    isLoaded,
    totalCount: resolvedItems.length,
    items,
    filterKey: activeFilter,
    setFilterKey,
    filterCounts,
    sortKey,
    setSortKey,
    handleRemoveItem: toggleWithUndo,
    handleClearAll: clearWithUndo,
  };
}

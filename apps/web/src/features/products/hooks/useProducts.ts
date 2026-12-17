"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { useLenis } from "lenis/react";
import { type GridSize, type SortKey, type Locale, type ProductFilterParams } from "../types/products.types";
import { type CatalogCard } from "../utils/catalogView";
import {
  colorKeys,
  collectionOptions,
  fromKey,
  materialKeys,
  maxPrice,
  minPrice,
  matchCollection,
  purchaseOptions,
} from "../constants/filters";
import { scoreProduct } from "../utils/search";

const pageSizeMap: Record<GridSize, number> = {
  3: 15,
  4: 16,
  5: 20,
};

/** Đọc bộ lọc ban đầu từ URL — giá trị không hợp lệ thì bỏ qua (không lọc) */
function parseFilterParams(params: ProductFilterParams, catalog: CatalogCard[], priceCeiling: number) {
  const color = fromKey(colorKeys, params.color);
  const material = fromKey(materialKeys, params.material);
  const price = Number(params.maxPrice);
  return {
    collections: params.category && (collectionOptions.some((col) => col.id === params.category) || catalog.some((product) => product.categorySlug === params.category || product.collectionSlugs.includes(params.category ?? ""))) ? [params.category] : [],
    purchaseTypes: purchaseOptions.some((option) => option.id === params.type) ? [params.type as string] : [],
    colors: color ? [color] : [],
    materials: material ? [material] : [],
    priceLimit: Number.isFinite(price) && price >= minPrice && price < priceCeiling ? price : priceCeiling,
  };
}

export function useProducts(productCatalog: CatalogCard[], filterParams: ProductFilterParams = {}, initialQuery = "") {
  const priceCeiling = productCatalog.reduce((highest, product) => Math.max(highest, Math.ceil(product.numericPrice / 100000) * 100000), maxPrice);
  const locale = useLocale() as Locale;
  // Từ khóa ban đầu lấy từ `?q=` (ô tìm kiếm trên header)
  const [searchQuery, setSearchQuery] = useState(initialQuery);

  // Mặc định hiển thị toàn bộ sản phẩm — khách tự thu hẹp bằng bộ lọc
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  // Bộ lọc ban đầu từ URL (màn khác dẫn sang) — chỉ đọc lúc dựng; trang đổi URL thì ProductsCollection dựng lại theo `key`
  const [initialFilters] = useState(() => parseFilterParams(filterParams, productCatalog, priceCeiling));
  const [selectedCollections, setSelectedCollections] = useState<string[]>(initialFilters.collections);

  const [selectedPurchaseTypes, setSelectedPurchaseTypes] = useState<string[]>(initialFilters.purchaseTypes);
  const [selectedColors, setSelectedColors] = useState<string[]>(initialFilters.colors);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>(initialFilters.materials);
  const [priceLimit, setPriceLimit] = useState(initialFilters.priceLimit);
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [gridSize, setGridSize] = useState<GridSize>(4);
  const [currentPage, setCurrentPage] = useState(1);
  const productListTopRef = useRef<HTMLDivElement>(null);
  const lenis = useLenis();
  const pageSize = pageSizeMap[gridSize];

  const filteredProducts = useMemo(() => {
    const filtered = productCatalog.filter((product) => {
      // Không phân biệt dấu, tìm cả tên / mô tả / chất liệu / danh mục / màu / hình thức mua (dùng chung với header)
      const searchMatch = !searchQuery.trim() || scoreProduct(product, searchQuery, locale) > 0;
      const categoryMatch = selectedCategories.length === 0 || selectedCategories.includes(product.categorySlug);
      const collectionMatch =
        selectedCollections.length === 0 ||
        selectedCollections.some((colId) => matchCollection(product, colId));
      const purchaseMatch = selectedPurchaseTypes.length === 0 || (selectedPurchaseTypes.includes("ready") && product.purchaseType === "ready") || (selectedPurchaseTypes.includes("custom") && product.canTailor);
      const colorMatch =
        selectedColors.length === 0 || product.colors.some((color) => selectedColors.some((selected) => color.name.includes(selected)));
      const materialMatch = selectedMaterials.length === 0 || selectedMaterials.includes(product.material);

      return (!filterParams.sale || Boolean(product.originalPrice)) && searchMatch && categoryMatch && collectionMatch && purchaseMatch && colorMatch && materialMatch && product.numericPrice <= priceLimit;
    });

    return filtered.sort((a, b) => {
      if (sortKey === "priceAsc") return a.numericPrice - b.numericPrice;
      if (sortKey === "priceDesc") return b.numericPrice - a.numericPrice;
      if (sortKey === "bestSeller") return b.popularity - a.popularity;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [productCatalog, filterParams.sale, priceLimit, searchQuery, selectedCategories, selectedCollections, selectedColors, selectedMaterials, selectedPurchaseTypes, sortKey, locale]);

  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageStart = (safePage - 1) * pageSize;
  const visibleProducts = useMemo(() => filteredProducts.slice(pageStart, pageStart + pageSize), [filteredProducts, pageStart, pageSize]);

  const scrollToProductListTop = useCallback(() => {
    window.requestAnimationFrame(() => {
      const productListTop = productListTopRef.current;

      if (!productListTop) return;

      if (lenis) {
        lenis.scrollTo(productListTop, {
          duration: 1.1,
          // Chừa chỗ cho header dính (80px) — thanh tìm kiếm ghim ngay bên dưới
          offset: -80,
        });
        return;
      }

      productListTop.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, [lenis]);

  // Đến từ CTA banner sự kiện (`?category=...#product-list`): cuộn tới danh sách một lần sau khi dựng.
  // Chỉ là hiệu ứng cuộn (không đồng bộ state); ref chặn chạy lại khi `lenis` khởi tạo xong muộn.
  const hasScrolledToHash = useRef(false);
  useEffect(() => {
    if (hasScrolledToHash.current || window.location.hash !== "#product-list") return;
    hasScrolledToHash.current = true;
    scrollToProductListTop();
  }, [scrollToProductListTop]);

  const resetPageAndScroll = useCallback(() => {
    setCurrentPage(1);
    scrollToProductListTop();
  }, [scrollToProductListTop]);

  const setPageAndScroll = useCallback((page: number) => {
    setCurrentPage(page);
    scrollToProductListTop();
  }, [scrollToProductListTop]);

  const toggleValue = (value: string, values: string[], setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
    resetPageAndScroll();
  };

  /** Số nhóm lọc đang bật (không tính ô tìm kiếm) — dùng để hiện nút "Xóa tất cả" */
  const activeFilterCount =
    selectedCategories.length +
    selectedCollections.length +
    selectedPurchaseTypes.length +
    selectedColors.length +
    selectedMaterials.length +
    (priceLimit < priceCeiling ? 1 : 0);

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategories([]);
    setSelectedCollections([]);
    setSelectedPurchaseTypes([]);
    setSelectedColors([]);
    setSelectedMaterials([]);
    setPriceLimit(priceCeiling);
    resetPageAndScroll();
  };

  return {
    locale,
    searchQuery,
    setSearchQuery,
    selectedCategories,
    setSelectedCategories,
    selectedCollections,
    setSelectedCollections,
    selectedPurchaseTypes,
    setSelectedPurchaseTypes,
    selectedColors,
    setSelectedColors,
    selectedMaterials,
    setSelectedMaterials,
    priceLimit,
    priceCeiling,
    setPriceLimit,
    sortKey,
    setSortKey,
    gridSize,
    setGridSize,
    currentPage,
    setCurrentPage,
    productListTopRef,
    filteredProducts,
    visibleProducts,
    pageCount,
    safePage,
    pageSize,
    resetPageAndScroll,
    setPageAndScroll,
    toggleValue,
    activeFilterCount,
    clearFilters,
  };
}

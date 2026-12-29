"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useLenis } from "lenis/react";
import {
  type CatalogCollection,
  type CatalogListQuery,
  type CatalogPaginationMeta,
  type CatalogProduct,
  type CatalogPurchaseType,
  type PublicProductFilters,
} from "@repo/shared/catalog";
import { fetchPublicCatalogPage, fetchPublicProductFilters } from "../api/catalog.api";
import { type GridSize, type Locale, type SortKey } from "../types/products.types";
import { toCatalogCard } from "../utils/catalogView";

export const PRODUCTS_PAGE_SIZE_MAP: Record<GridSize, number> = {
  3: 15,
  4: 16,
  5: 20,
};

const DEFAULT_PRICE_STEP = 100_000;
const FALLBACK_PRICE_CEILING = 5_000_000;

function computePriceCeiling(maxPrice: number): number {
  if (maxPrice <= 0) return FALLBACK_PRICE_CEILING;
  return Math.max(DEFAULT_PRICE_STEP, Math.ceil(maxPrice / DEFAULT_PRICE_STEP) * DEFAULT_PRICE_STEP);
}

const VALID_SORTS = new Set<SortKey>(["newest", "bestSeller", "priceAsc", "priceDesc", "rating"]);

export interface UseProductsOptions {
  initialProducts: CatalogProduct[];
  initialCollections?: CatalogCollection[];
  initialMeta: CatalogPaginationMeta;
  initialFilters: PublicProductFilters;
  initialQuery: CatalogListQuery;
}

/**
 * Hook quản lý màn danh sách sản phẩm nối trực tiếp 2 API BE:
 * - `GET /api/products/filters`: cây danh mục cha/con và bộ lọc động thu hẹp theo ngữ cảnh.
 * - `GET /api/products`: tìm kiếm không dấu, lọc đa chiều, sắp xếp và phân trang phía server.
 */
export function useProducts({
  initialProducts,
  initialCollections = [],
  initialMeta,
  initialFilters,
  initialQuery,
}: UseProductsOptions) {
  const locale = useLocale() as Locale;
  const initialPriceCeiling = computePriceCeiling(initialFilters.priceRange.max);

  const [searchQuery, setSearchQuery] = useState(initialQuery.q ?? "");
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.q ?? "");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(initialQuery.category?.[0] ?? null);
  const [selectedCollections, setSelectedCollections] = useState<string[]>(initialQuery.collection ?? []);
  const [selectedPurchaseTypes, setSelectedPurchaseTypes] = useState<CatalogPurchaseType[]>(
    initialQuery.purchaseType ?? []
  );
  const [selectedColors, setSelectedColors] = useState<string[]>(initialQuery.color ?? []);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>(initialQuery.material ?? []);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(initialQuery.size ?? []);
  const [selectedAttributes, setSelectedAttributes] = useState<string[]>(initialQuery.attribute ?? []);
  const [onSaleOnly, setOnSaleOnly] = useState<boolean>(Boolean(initialQuery.onSale));
  const [customPriceLimit, setCustomPriceLimit] = useState<number | null>(
    initialQuery.maxPrice !== undefined && initialQuery.maxPrice < initialPriceCeiling ? initialQuery.maxPrice : null
  );
  const [sortKey, setSortKey] = useState<SortKey>(
    initialQuery.sort && VALID_SORTS.has(initialQuery.sort as SortKey) ? (initialQuery.sort as SortKey) : "newest"
  );
  const [gridSize, setGridSize] = useState<GridSize>(4);
  const [currentPage, setCurrentPage] = useState<number>(initialQuery.page ?? 1);

  const productListTopRef = useRef<HTMLDivElement>(null);
  const lenis = useLenis();
  const pageSize = PRODUCTS_PAGE_SIZE_MAP[gridSize];

  // Debounce từ khóa tìm kiếm 280ms để không gọi API dày đặc mỗi phím gõ
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // 1. Query bộ lọc động theo ngữ cảnh (category / collection / onSale)
  const filtersScope = useMemo(
    () => ({
      category: selectedCategory ? [selectedCategory] : undefined,
      collection: selectedCollections.length > 0 ? selectedCollections : undefined,
      onSale: onSaleOnly ? true : undefined,
    }),
    [selectedCategory, selectedCollections, onSaleOnly]
  );

  const isInitialFilterScope =
    (selectedCategory ?? null) === (initialQuery.category?.[0] ?? null) &&
    JSON.stringify(selectedCollections) === JSON.stringify(initialQuery.collection ?? []) &&
    onSaleOnly === Boolean(initialQuery.onSale);

  const filtersQuery = useQuery({
    queryKey: ["products", "filters", filtersScope],
    queryFn: ({ signal }) => fetchPublicProductFilters(filtersScope, signal),
    initialData: isInitialFilterScope ? initialFilters : undefined,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const filters = filtersQuery.data ?? initialFilters;
  const priceCeiling = computePriceCeiling(filters.priceRange.max);
  const priceLimit = customPriceLimit !== null ? Math.min(customPriceLimit, priceCeiling) : priceCeiling;

  const setPriceLimit = useCallback(
    (next: number) => {
      setCustomPriceLimit(next >= priceCeiling ? null : Math.max(0, next));
    },
    [priceCeiling]
  );

  // 2. Query danh sách sản phẩm phân trang từ BE (`includeFilters: false` vì đã có query filters riêng)
  const listQuery = useMemo<CatalogListQuery>(() => {
    const query: CatalogListQuery = {
      page: currentPage,
      limit: pageSize,
      sort: sortKey,
      includeFilters: false,
    };
    if (debouncedQuery) query.q = debouncedQuery;
    if (selectedCategory) query.category = [selectedCategory];
    if (selectedCollections.length > 0) query.collection = selectedCollections;
    if (selectedPurchaseTypes.length > 0) query.purchaseType = selectedPurchaseTypes;
    if (selectedColors.length > 0) query.color = selectedColors;
    if (selectedMaterials.length > 0) query.material = selectedMaterials;
    if (selectedSizes.length > 0) query.size = selectedSizes;
    if (selectedAttributes.length > 0) query.attribute = selectedAttributes;
    if (onSaleOnly) query.onSale = true;
    if (customPriceLimit !== null && customPriceLimit < priceCeiling) query.maxPrice = customPriceLimit;
    return query;
  }, [
    currentPage,
    pageSize,
    sortKey,
    debouncedQuery,
    selectedCategory,
    selectedCollections,
    selectedPurchaseTypes,
    selectedColors,
    selectedMaterials,
    selectedSizes,
    selectedAttributes,
    onSaleOnly,
    customPriceLimit,
    priceCeiling,
  ]);

  const initialListKey = useMemo(
    () =>
      JSON.stringify({
        page: initialQuery.page ?? 1,
        limit: initialQuery.limit ?? PRODUCTS_PAGE_SIZE_MAP[4],
        sort:
          initialQuery.sort && VALID_SORTS.has(initialQuery.sort as SortKey)
            ? (initialQuery.sort as SortKey)
            : "newest",
        includeFilters: false,
        ...(initialQuery.q ? { q: initialQuery.q } : {}),
        ...(initialQuery.category?.length ? { category: initialQuery.category } : {}),
        ...(initialQuery.collection?.length ? { collection: initialQuery.collection } : {}),
        ...(initialQuery.purchaseType?.length ? { purchaseType: initialQuery.purchaseType } : {}),
        ...(initialQuery.color?.length ? { color: initialQuery.color } : {}),
        ...(initialQuery.material?.length ? { material: initialQuery.material } : {}),
        ...(initialQuery.size?.length ? { size: initialQuery.size } : {}),
        ...(initialQuery.attribute?.length ? { attribute: initialQuery.attribute } : {}),
        ...(initialQuery.onSale ? { onSale: true } : {}),
        ...(initialQuery.maxPrice !== undefined && initialQuery.maxPrice < initialPriceCeiling
          ? { maxPrice: initialQuery.maxPrice }
          : {}),
      }),
    [initialQuery, initialPriceCeiling]
  );

  const isInitialList = JSON.stringify(listQuery) === initialListKey;

  const productsQuery = useQuery({
    queryKey: ["products", "list", listQuery],
    queryFn: ({ signal }) => fetchPublicCatalogPage(listQuery, signal),
    initialData: isInitialList
      ? {
          data: { products: initialProducts, collections: initialCollections, sale: initialFilters.sale },
          meta: initialMeta,
        }
      : undefined,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  // Đồng bộ URL nhẹ (không trigger điều hướng lại trang) để chia sẻ / F5 giữ đúng trạng thái lọc
  const didMountRef = useRef(false);
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const params = new URLSearchParams();
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (selectedCategory) params.set("category", selectedCategory);
    if (selectedCollections.length > 0) params.set("collection", selectedCollections.join(","));
    if (selectedPurchaseTypes.length > 0) params.set("type", selectedPurchaseTypes.join(","));
    if (selectedColors.length > 0) params.set("color", selectedColors.join(","));
    if (selectedMaterials.length > 0) params.set("material", selectedMaterials.join(","));
    if (selectedSizes.length > 0) params.set("size", selectedSizes.join(","));
    if (selectedAttributes.length > 0) params.set("attribute", selectedAttributes.join(","));
    if (onSaleOnly) params.set("sale", "1");
    if (customPriceLimit !== null && customPriceLimit < priceCeiling) params.set("maxPrice", String(customPriceLimit));
    if (sortKey !== "newest") params.set("sort", sortKey);
    if (currentPage > 1) params.set("page", String(currentPage));
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    // Giữ nguyên window.history.state để không làm mất state điều hướng nội bộ của Next.js App Router
    window.history.replaceState(window.history.state, "", nextUrl);
  }, [
    debouncedQuery,
    selectedCategory,
    selectedCollections,
    selectedPurchaseTypes,
    selectedColors,
    selectedMaterials,
    selectedSizes,
    selectedAttributes,
    onSaleOnly,
    customPriceLimit,
    priceCeiling,
    sortKey,
    currentPage,
  ]);

  const scrollToProductListTop = useCallback(
    (force = false) => {
      window.requestAnimationFrame(() => {
        const productListTop = productListTopRef.current;
        if (!productListTop) return;

        // Chỉ cuộn ngược lên mốc danh sách khi người dùng đã cuộn sâu xuống dưới (tránh cuộn che mất đầu trang/banner)
        const headerHeight =
          parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-header-h")) || 80;
        if (!force && productListTop.getBoundingClientRect().top >= headerHeight) {
          return;
        }

        if (lenis) {
          lenis.scrollTo(productListTop, {
            duration: 1.1,
            offset: -80,
          });
          return;
        }

        productListTop.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    },
    [lenis]
  );

  // Đến từ CTA banner sự kiện (`?collection=...#product-list`): cuộn tới danh sách một lần sau khi dựng.
  const hasScrolledToHash = useRef(false);
  useEffect(() => {
    if (hasScrolledToHash.current || window.location.hash !== "#product-list") return;
    hasScrolledToHash.current = true;
    scrollToProductListTop(true);
  }, [scrollToProductListTop]);

  const resetPage = useCallback(() => {
    setCurrentPage(1);
  }, []);

  const resetPageAndScroll = useCallback(() => {
    setCurrentPage(1);
    scrollToProductListTop();
  }, [scrollToProductListTop]);

  const setPageAndScroll = useCallback(
    (page: number) => {
      setCurrentPage(page);
      scrollToProductListTop();
    },
    [scrollToProductListTop]
  );

  const toggleValue = useCallback(
    <T extends string>(value: T, values: T[], setter: React.Dispatch<React.SetStateAction<T[]>>) => {
      setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
      resetPageAndScroll();
    },
    [resetPageAndScroll]
  );

  const visibleProducts = useMemo(
    () => (productsQuery.data?.data.products ?? []).map(toCatalogCard),
    [productsQuery.data]
  );

  const collections = useMemo(
    () =>
      productsQuery.data?.data.collections?.length
        ? productsQuery.data.data.collections
        : initialCollections,
    [productsQuery.data, initialCollections]
  );

  const meta = productsQuery.data?.meta ?? initialMeta;
  const pageCount = Math.max(1, meta.totalPages);
  const safePage = Math.min(currentPage, pageCount);

  /** Tổng số bộ lọc đang bật (gồm cả danh mục, không tính ô tìm kiếm) */
  const activeFilterCount =
    (selectedCategory ? 1 : 0) +
    selectedCollections.length +
    selectedPurchaseTypes.length +
    selectedColors.length +
    selectedMaterials.length +
    selectedSizes.length +
    selectedAttributes.length +
    (onSaleOnly ? 1 : 0) +
    (priceLimit < priceCeiling ? 1 : 0);

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setDebouncedQuery("");
    setSelectedCategory(null);
    setSelectedCollections([]);
    setSelectedPurchaseTypes([]);
    setSelectedColors([]);
    setSelectedMaterials([]);
    setSelectedSizes([]);
    setSelectedAttributes([]);
    setOnSaleOnly(false);
    setCustomPriceLimit(null);
    resetPageAndScroll();
  }, [resetPageAndScroll]);

  return {
    locale,
    filters,
    collections,
    isFetching: productsQuery.isFetching,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedCollections,
    setSelectedCollections,
    selectedPurchaseTypes,
    setSelectedPurchaseTypes,
    selectedColors,
    setSelectedColors,
    selectedMaterials,
    setSelectedMaterials,
    selectedSizes,
    setSelectedSizes,
    selectedAttributes,
    setSelectedAttributes,
    onSaleOnly,
    setOnSaleOnly,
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
    visibleProducts,
    meta,
    pageCount,
    safePage,
    pageSize,
    resetPage,
    resetPageAndScroll,
    setPageAndScroll,
    toggleValue,
    activeFilterCount,
    clearFilters,
  };
}

export * from "./components/ProductsCollection";
export * from "./components/CatalogUnavailableState";
export * from "./components/ProductDetailClient";
export * from "./components/ProductDetail";
export * from "./components/ProductPreviewView";
export * from "./components/ProductEventBanner";
export * from "./components/CollectionBannerCarousel";
export * from "./components/ProductCard";
export * from "./types/products.types";
export * from "./hooks/useProducts";
export * from "./hooks/useProductDetail";
export * from "./utils/search";
export * from "./store/searchHistoryStore";

// Dữ liệu mock (tạm thời công khai cho trang chi tiết & trang chủ) — thay bằng API khi có module products
export { productCatalog, mockProducts } from "./data/mockProducts";
export { mockDetailProducts } from "./data/detailMockProduct";
export { fetchPublicCatalog, fetchPublicCatalogPage, fetchPublicProduct, fetchPublicProductFilters } from "./api/catalog.api";
export { fetchHeaderSearch, trackHeaderSearch } from "./api/search.api";
export { toCatalogCard, type CatalogCard } from "./utils/catalogView";

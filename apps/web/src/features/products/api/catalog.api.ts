import { type ApiResponse } from "@repo/shared";
import {
  CATALOG_DEFAULT_LIMIT,
  CATALOG_DEFAULT_PAGE,
  type CatalogFiltersQuery,
  type CatalogListQuery,
  type CatalogPaginationMeta,
  type CatalogProductDetail,
  type PublicCatalog,
  type PublicProductFilters,
} from "@repo/shared/catalog";
import { apiClient, HttpError } from "@/lib/api-client";

/** Chuyển đối tượng tham số lọc danh mục thành chuỗi query chuẩn gửi BE */
function buildCatalogSearchParams(query?: CatalogListQuery): string {
  if (!query) return "";
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set("q", query.q.trim());
  const setList = (key: string, values?: readonly string[]) => {
    if (values && values.length > 0) params.set(key, values.join(","));
  };
  setList("category", query.category);
  setList("group", query.group);
  setList("collection", query.collection);
  setList("saleMode", query.saleMode);
  setList("purchaseType", query.purchaseType);
  setList("color", query.color);
  setList("material", query.material);
  setList("size", query.size);
  setList("attribute", query.attribute);
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.onSale !== undefined) params.set("onSale", String(query.onSale));
  if (query.featured !== undefined) params.set("featured", String(query.featured));
  if (query.inStock !== undefined) params.set("inStock", String(query.inStock));
  if (query.sort) params.set("sort", query.sort);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.includeFilters !== undefined) params.set("includeFilters", String(query.includeFilters));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Lấy danh sách sản phẩm công khai kèm thông tin phân trang `meta` và bộ lọc động `filters`.
 */
export async function fetchPublicCatalogPage(
  query?: CatalogListQuery,
  signal?: AbortSignal
): Promise<{ data: PublicCatalog; meta: CatalogPaginationMeta }> {
  const result = await apiClient.get<ApiResponse<PublicCatalog>>(
    `/api/products${buildCatalogSearchParams(query)}`,
    {
      skipAuth: true,
      signal,
      next: { revalidate: 30 },
    }
  );
  if (result.status !== "success" || !result.data) throw new Error("CATALOG_LOAD_FAILED");
  const totalItems = result.meta?.totalItems ?? result.data.products.length;
  const page = result.meta?.page ?? query?.page ?? CATALOG_DEFAULT_PAGE;
  const limit = result.meta?.limit ?? query?.limit ?? CATALOG_DEFAULT_LIMIT;
  const totalPages = result.meta?.totalPages ?? (totalItems === 0 ? 0 : Math.ceil(totalItems / limit));
  return {
    data: result.data,
    meta: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: totalPages > 0 && page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
    },
  };
}

/**
 * Tiện ích tương thích ngược cho các màn gọi danh mục không phân trang chi tiết (Trang chủ, SearchOverlay...).
 */
export async function fetchPublicCatalog(signal?: AbortSignal): Promise<PublicCatalog> {
  const { data } = await fetchPublicCatalogPage({ limit: 100 }, signal);
  return data;
}

/** Lấy cây danh mục cha/con và bộ lọc động của cửa hàng (hỗ trợ thu hẹp theo ngữ cảnh hoặc `includeEmpty`) */
export async function fetchPublicProductFilters(
  query?: CatalogFiltersQuery,
  signal?: AbortSignal
): Promise<PublicProductFilters> {
  const params = new URLSearchParams();
  if (query?.category?.length) params.set("category", query.category.join(","));
  if (query?.group?.length) params.set("group", query.group.join(","));
  if (query?.collection?.length) params.set("collection", query.collection.join(","));
  if (query?.onSale !== undefined) params.set("onSale", String(query.onSale));
  if (query?.inStock !== undefined) params.set("inStock", String(query.inStock));
  if (query?.includeEmpty !== undefined) params.set("includeEmpty", String(query.includeEmpty));
  const qs = params.toString();
  const result = await apiClient.get<ApiResponse<PublicProductFilters>>(
    `/api/products/filters${qs ? `?${qs}` : ""}`,
    {
      skipAuth: true,
      signal,
      next: { revalidate: 60 },
    }
  );
  if (result.status !== "success" || !result.data) throw new Error("PRODUCT_FILTERS_LOAD_FAILED");
  return result.data;
}

/** Lấy chi tiết sản phẩm công khai theo slug */
export async function fetchPublicProduct(slug: string): Promise<CatalogProductDetail | null> {
  try {
    const result = await apiClient.get<ApiResponse<CatalogProductDetail>>(
      `/api/products/${encodeURIComponent(slug)}`,
      {
        skipAuth: true,
        next: { revalidate: 30 },
      }
    );
    return result.status === "success" ? (result.data ?? null) : null;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

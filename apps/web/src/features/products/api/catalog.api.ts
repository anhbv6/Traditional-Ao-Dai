import { type ApiResponse } from "@repo/shared";
import {
  CATALOG_DEFAULT_LIMIT,
  CATALOG_DEFAULT_PAGE,
  PRODUCT_REVIEW_DEFAULT_LIMIT,
  type CatalogFiltersQuery,
  type CatalogListQuery,
  type CatalogPaginationMeta,
  type CatalogProductDetail,
  type CatalogReviewItem,
  type CatalogReviewListQuery,
  type CatalogReviewReply,
  type CreateProductReviewPayload,
  type CreateProductReviewReplyPayload,
  type HelpfulVoteValue,
  type ProductReviewVoteResult,
  type PublicCatalog,
  type PublicProductFilters,
  type PublicProductReviews,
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

const CATALOG_CACHE_TAG = "catalog";

/**
 * Lấy danh sách sản phẩm công khai kèm thông tin phân trang `meta` và bộ lọc động `filters`.
 */
export async function fetchPublicCatalogPage(
  query?: CatalogListQuery,
  signal?: AbortSignal
): Promise<{ data: PublicCatalog; meta: CatalogPaginationMeta }> {
  const hasFreeTextQuery = Boolean(query?.q?.trim());
  const result = await apiClient.get<ApiResponse<PublicCatalog>>(
    `/api/products${buildCatalogSearchParams(query)}`,
    {
      skipAuth: true,
      signal,
      ...(hasFreeTextQuery ? { cache: "no-store" } : { next: { revalidate: 30, tags: [CATALOG_CACHE_TAG] } }),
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
      next: { revalidate: 60, tags: [CATALOG_CACHE_TAG] },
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
        next: { revalidate: 30, tags: [CATALOG_CACHE_TAG, `product:${slug}`] },
      }
    );
    return result.status === "success" ? (result.data ?? null) : null;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

/** Lấy danh sách đánh giá & phản hồi công khai của sản phẩm (kèm thống kê phân bố sao và quyền người xem) */
export async function fetchProductReviews(
  slug: string,
  query?: CatalogReviewListQuery,
  signal?: AbortSignal
): Promise<{ data: PublicProductReviews; meta: CatalogPaginationMeta }> {
  const params = new URLSearchParams();
  if (query?.page !== undefined) params.set("page", String(query.page));
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  if (query?.rating !== undefined) params.set("rating", String(query.rating));
  if (query?.hasMedia !== undefined) params.set("hasMedia", String(query.hasMedia));
  if (query?.verifiedOnly !== undefined) params.set("verifiedOnly", String(query.verifiedOnly));
  if (query?.sort) params.set("sort", query.sort);
  const qs = params.toString();

  const result = await apiClient.get<ApiResponse<PublicProductReviews>>(
    `/api/products/${encodeURIComponent(slug)}/reviews${qs ? `?${qs}` : ""}`,
    { signal }
  );
  if (result.status !== "success" || !result.data) throw new Error("PRODUCT_REVIEWS_LOAD_FAILED");
  const totalItems = result.meta?.totalItems ?? result.data.reviews.length;
  const page = result.meta?.page ?? query?.page ?? 1;
  const limit = result.meta?.limit ?? query?.limit ?? PRODUCT_REVIEW_DEFAULT_LIMIT;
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

/** Gửi đánh giá mới cho sản phẩm (bắt buộc đăng nhập, mặc định chờ duyệt) */
export async function createProductReviewApi(
  slug: string,
  payload: CreateProductReviewPayload
): Promise<{ data: CatalogReviewItem; message: string }> {
  const result = await apiClient.post<ApiResponse<CatalogReviewItem>>(
    `/api/products/${encodeURIComponent(slug)}/reviews`,
    payload
  );
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return { data: result.data, message: result.message ?? "PRODUCT_REVIEW_CREATED" };
}

/** Tự xóa mềm đánh giá của chính mình */
export async function deleteProductReviewApi(slug: string, reviewId: string): Promise<{ message: string }> {
  const result = await apiClient.delete<ApiResponse<{ id: string }>>(
    `/api/products/${encodeURIComponent(slug)}/reviews/${encodeURIComponent(reviewId)}`
  );
  if (result.status !== "success") throw new Error(result.message || "DEFAULT_ERROR");
  return { message: result.message ?? "PRODUCT_REVIEW_DELETED" };
}

/** Bình chọn Hữu ích / Không hữu ích (hoặc gỡ) cho đánh giá sản phẩm */
export async function voteProductReviewApi(
  slug: string,
  reviewId: string,
  vote: HelpfulVoteValue | null
): Promise<ProductReviewVoteResult> {
  const result = await apiClient.put<ApiResponse<ProductReviewVoteResult>>(
    `/api/products/${encodeURIComponent(slug)}/reviews/${encodeURIComponent(reviewId)}/vote`,
    { vote }
  );
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return result.data;
}

/** Gửi bình luận phản hồi 1 cấp dưới đánh giá (bắt buộc đăng nhập, mặc định chờ duyệt) */
export async function createProductReviewReplyApi(
  slug: string,
  reviewId: string,
  payload: CreateProductReviewReplyPayload
): Promise<{ data: CatalogReviewReply; message: string }> {
  const result = await apiClient.post<ApiResponse<CatalogReviewReply>>(
    `/api/products/${encodeURIComponent(slug)}/reviews/${encodeURIComponent(reviewId)}/replies`,
    payload
  );
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return { data: result.data, message: result.message ?? "PRODUCT_REVIEW_REPLY_CREATED" };
}

/** Tự xóa mềm phản hồi của chính mình */
export async function deleteProductReviewReplyApi(
  slug: string,
  reviewId: string,
  replyId: string
): Promise<{ message: string }> {
  const result = await apiClient.delete<ApiResponse<{ id: string }>>(
    `/api/products/${encodeURIComponent(slug)}/reviews/${encodeURIComponent(reviewId)}/replies/${encodeURIComponent(replyId)}`
  );
  if (result.status !== "success") throw new Error(result.message || "DEFAULT_ERROR");
  return { message: result.message ?? "PRODUCT_REVIEW_REPLY_DELETED" };
}

/** Bình chọn Hữu ích / Không hữu ích (hoặc gỡ) cho phản hồi dưới đánh giá */
export async function voteProductReviewReplyApi(
  slug: string,
  reviewId: string,
  replyId: string,
  vote: HelpfulVoteValue | null
): Promise<ProductReviewVoteResult> {
  const result = await apiClient.put<ApiResponse<ProductReviewVoteResult>>(
    `/api/products/${encodeURIComponent(slug)}/reviews/${encodeURIComponent(reviewId)}/replies/${encodeURIComponent(replyId)}/vote`,
    { vote }
  );
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return result.data;
}

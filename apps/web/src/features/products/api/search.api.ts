import type { ApiResponse, Locale } from "@repo/shared";
import type { HeaderSearchResponse } from "@repo/shared/search";
import { apiClient } from "@/lib/api-client";

export interface FetchHeaderSearchParams {
  q?: string;
  locale: Locale;
  limit?: number;
  /** Các từ khóa tìm gần đây để tăng độ liên quan gợi ý sản phẩm */
  recent?: string[];
  /** Slug sản phẩm khách đã thích / bỏ giỏ để cá nhân hóa gợi ý */
  context?: string[];
  /** Slug sản phẩm đã có trong giỏ hàng để tránh gợi ý trùng */
  exclude?: string[];
}

/**
 * Gọi API tìm kiếm & gợi ý thông minh trên Header (`GET /api/search`).
 */
export async function fetchHeaderSearch(
  { q, locale, limit, recent, context, exclude }: FetchHeaderSearchParams,
  signal?: AbortSignal
): Promise<HeaderSearchResponse> {
  const params: Record<string, string | number> = { locale };
  if (q && q.trim()) params.q = q.trim();
  if (limit !== undefined) params.limit = limit;
  if (recent && recent.length > 0) params.recent = recent.slice(0, 6).join(",");
  if (context && context.length > 0) params.context = context.slice(0, 10).join(",");
  if (exclude && exclude.length > 0) params.exclude = exclude.slice(0, 10).join(",");

  const result = await apiClient.get<ApiResponse<HeaderSearchResponse>>("/api/search", {
    params,
    skipAuth: true,
    signal,
  });

  if (result.status !== "success" || !result.data) {
    throw new Error(result.message || "DEFAULT_ERROR");
  }
  return result.data;
}

/** Ghi nhận từ khóa khách đã xác nhận tìm / bấm mở kết quả vào bảng xu hướng Redis (không chặn UI) */
export function trackHeaderSearch(q: string, locale: Locale): void {
  const trimmed = q.trim();
  if (trimmed.length < 2) return;
  void apiClient
    .post<ApiResponse<{ tracked: boolean }>>("/api/search/track", { q: trimmed, locale }, { skipAuth: true })
    .catch(() => {
      // Bỏ qua âm thầm nếu mất mạng — không ảnh hưởng trải nghiệm điều hướng
    });
}

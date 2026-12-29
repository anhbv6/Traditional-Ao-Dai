import type { ApiResponse, Locale } from "@repo/shared";
import { apiClient } from "@/lib/api-client";
import type { PublicFaqsData } from "../types/faqs.types";

/** Tag cache dùng chung với Admin CMS (`cms.actions.ts`) để làm mới ngay khi Admin sửa FAQ */
export const FAQS_CACHE_TAG = "cms-faqs";
const FAQS_REVALIDATE_SECONDS = 120;

/**
 * Lấy danh sách chủ đề & câu hỏi thường gặp công khai từ Backend (gọi ở Server Component cho SEO).
 * Trả `null` khi API tạm gián đoạn để giao diện hiện trạng thái thông báo phù hợp.
 */
export async function fetchPublicFaqs(locale: Locale): Promise<PublicFaqsData | null> {
  try {
    const res = await apiClient.get<ApiResponse<PublicFaqsData>>("/api/cms/faqs", {
      params: { locale },
      skipAuth: true,
      next: { revalidate: FAQS_REVALIDATE_SECONDS, tags: [FAQS_CACHE_TAG] },
      signal: AbortSignal.timeout(2500),
    });
    if (res.status !== "success" || !res.data) return null;
    return {
      topics: Array.isArray(res.data.topics) ? res.data.topics : [],
      items: Array.isArray(res.data.items) ? res.data.items : [],
    };
  } catch (error) {
    console.error("Lỗi fetchPublicFaqs:", error instanceof Error ? error.message : error);
    return null;
  }
}

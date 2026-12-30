import type { ApiResponse, Locale } from "@repo/shared";
import type { LegalDocumentSlug, PublicLegalDocument } from "@repo/shared/legal";
import { apiClient } from "@/lib/api-client";

/** Tag cache dùng chung với Admin CMS (`cms.actions.ts`) để làm mới ngay khi Admin sửa văn bản pháp lý */
export const LEGAL_CACHE_TAG = "cms-legal";
const LEGAL_REVALIDATE_SECONDS = 300;

/**
 * Lấy văn bản pháp lý công khai (`terms` | `privacy`) từ Express API ở Server Component.
 * Trả `null` khi chưa có bản lưu trong DB (404) hoặc API tạm gián đoạn để giao diện tự fallback về i18n JSON.
 */
export async function fetchPublicLegalDocument(
  slug: LegalDocumentSlug,
  locale: Locale,
): Promise<PublicLegalDocument | null> {
  try {
    const res = await apiClient.get<ApiResponse<PublicLegalDocument>>(`/api/cms/legal/${slug}`, {
      params: { locale },
      skipAuth: true,
      next: { revalidate: LEGAL_REVALIDATE_SECONDS, tags: [LEGAL_CACHE_TAG] },
      signal: AbortSignal.timeout(2500),
    });
    if (res.status !== "success" || !res.data) return null;
    return res.data;
  } catch {
    return null;
  }
}

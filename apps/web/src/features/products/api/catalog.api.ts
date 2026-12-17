import { type ApiResponse } from "@repo/shared";
import { type CatalogProductDetail, type PublicCatalog } from "@repo/shared/catalog";
import { apiClient, HttpError } from "@/lib/api-client";

export async function fetchPublicCatalog(signal?: AbortSignal): Promise<PublicCatalog> {
  const result = await apiClient.get<ApiResponse<PublicCatalog>>("/api/products", {
    skipAuth: true,
    signal,
    next: { revalidate: 30 },
  });
  if (result.status !== "success" || !result.data) throw new Error("CATALOG_LOAD_FAILED");
  return result.data;
}

export async function fetchPublicProduct(slug: string): Promise<CatalogProductDetail | null> {
  try {
    const result = await apiClient.get<ApiResponse<CatalogProductDetail>>(`/api/products/${encodeURIComponent(slug)}`, {
      skipAuth: true,
      next: { revalidate: 30 },
    });
    return result.status === "success" ? (result.data ?? null) : null;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

import "server-only";
import { cache } from "react";
import { type ApiResponse } from "@repo/shared";
import { resolveStorefrontAppearance, type PublicStorefrontSettings } from "@repo/shared/storefront-settings";
import { apiClient } from "./api-client";

export const STOREFRONT_SETTINGS_TAG = "storefront-settings";

/**
 * Đọc cấu hình công khai một lần trong mỗi request để metadata và các layout cùng dùng một bản.
 */
export const getStorefrontSettings = cache(async (): Promise<PublicStorefrontSettings["site"] | null> => {
  try {
    const response = await apiClient.get<ApiResponse<PublicStorefrontSettings>>("/api/cms/settings", {
      skipAuth: true,
      next: { tags: [STOREFRONT_SETTINGS_TAG], revalidate: 60 },
      signal: AbortSignal.timeout(2500),
    });
    if (response.status !== "success" || !response.data || response.data.siteVersion <= 0) return null;
    const { site } = response.data;
    if (site.theme.activeSeason) return site;
    return { ...site, theme: { ...site.theme, ...resolveStorefrontAppearance(site.theme) } };
  } catch {
    return null;
  }
});

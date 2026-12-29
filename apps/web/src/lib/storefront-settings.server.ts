import "server-only";
import { cache } from "react";
import { type ApiResponse } from "@repo/shared";
import { type PublicShippingPayment } from "@repo/shared/shipping-payment";
import { resolveStorefrontAppearance, type PublicStorefrontSettings } from "@repo/shared/storefront-settings";
import { apiClient } from "./api-client";

export const STOREFRONT_SETTINGS_TAG = "storefront-settings";

type PublicSettingsPayload = PublicStorefrontSettings & {
  shippingPayment?: PublicShippingPayment;
};

export interface StorefrontPublicConfig {
  site: PublicStorefrontSettings["site"] | null;
  shippingPayment: PublicShippingPayment | null;
}

/**
 * Đọc trọn bộ cấu hình công khai (thiết lập chung + vận chuyển / thanh toán) một lần mỗi request
 * để header, footer, trang Giới thiệu và trang Liên hệ cùng dùng chung cache.
 */
export const getStorefrontPublicConfig = cache(async (): Promise<StorefrontPublicConfig> => {
  try {
    const response = await apiClient.get<ApiResponse<PublicSettingsPayload>>("/api/cms/settings", {
      skipAuth: true,
      next: { tags: [STOREFRONT_SETTINGS_TAG], revalidate: 60 },
      signal: AbortSignal.timeout(2500),
    });
    if (response.status !== "success" || !response.data) {
      return { site: null, shippingPayment: null };
    }
    const { site, siteVersion, shippingPayment } = response.data;
    const resolvedSite =
      siteVersion > 0
        ? site.theme.activeSeason
          ? site
          : { ...site, theme: { ...site.theme, ...resolveStorefrontAppearance(site.theme) } }
        : null;
    return {
      site: resolvedSite,
      shippingPayment: shippingPayment ?? null,
    };
  } catch {
    return { site: null, shippingPayment: null };
  }
});

/**
 * Đọc cấu hình công khai một lần trong mỗi request để metadata và các layout cùng dùng một bản.
 */
export const getStorefrontSettings = cache(async (): Promise<PublicStorefrontSettings["site"] | null> => {
  const { site } = await getStorefrontPublicConfig();
  return site;
});

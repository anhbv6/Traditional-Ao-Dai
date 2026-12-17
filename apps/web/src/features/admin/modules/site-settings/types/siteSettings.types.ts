import type { SiteSettingsValue } from "@repo/shared/storefront-settings";

export {
  EFFECT_INTENSITIES,
  SEASON_THEMES,
  type EffectIntensity,
  type SeasonalEventConfig,
  type SeasonTheme,
  type SiteBrandSettings,
  type SiteSeoOpsSettings,
  type SiteSettingsValue,
  type SiteSocialSettings,
  type SiteThemeSettings,
  type StoreLocation,
} from "@repo/shared/storefront-settings";

export interface SiteProvinceOption {
  code: string;
  apiCode: number;
  name: string;
  fullName: string;
}

export interface SiteWardOption {
  code: number;
  name: string;
  divisionType: string;
}

/** Tóm tắt tài khoản ngân hàng đọc từ ShippingPaymentPolicy (chỉ hiển thị để tránh lệch nguồn sự thật) */
export interface LinkedBankSummary {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface SiteSettingsPageData {
  settings: SiteSettingsValue;
  provinces: SiteProvinceOption[];
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  bankSummary: LinkedBankSummary | null;
}

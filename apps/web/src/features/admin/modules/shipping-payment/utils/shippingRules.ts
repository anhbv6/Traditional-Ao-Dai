import { DEPOSIT_PERCENT_MAX, DEPOSIT_PERCENT_MIN } from "@repo/shared/orders";
import {
  isShippingPartnerConfigured,
  quoteDomesticShipping,
  quoteIntlShipping,
  resolvePaymentOptions,
  type DomesticDeliveryMode,
  type FreeReason,
  type MethodBlock,
  type SharedInternationalShippingQuote,
  type SharedPaymentOption,
  type SharedShippingQuote,
} from "@repo/shared/shipping-payment";
import {
  type BankAccount,
  type InternationalShippingZone,
  type ShippingPartnerCode,
  type ShippingPaymentSettings,
} from "../types/shippingPayment.types";

/*
 * Luật vận chuyển & thanh toán dùng chung cho màn cấu hình (thử tính đơn, kiểm tra cấu hình) và — khi nối DB —
 * phần tính lại đơn ở API (`orders.service` hiện dùng phí cố định STANDARD_SHIPPING_FEE). Server luôn tính lại.
 */

export const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const SWIFT_REGEX = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
/** Số tài khoản ngân hàng: 3–25 ký tự chữ không dấu hoặc số (hỗ trợ cả STK truyền thống và Alias/Nickname ngân hàng) */
export const ACCOUNT_NUMBER_REGEX = /^[A-Z0-9]{3,25}$/;

export const findInternationalZone = (countryCode: string, zones: InternationalShippingZone[]) =>
  zones.find((zone) => zone.countryCodes.includes(countryCode.toUpperCase())) ?? null;

export type { DomesticDeliveryMode, FreeReason, MethodBlock };
export type InternationalShippingQuote = SharedInternationalShippingQuote;
export type ShippingQuote = SharedShippingQuote;
export type PaymentOption = SharedPaymentOption;

export const isPartnerConfigured = isShippingPartnerConfigured;
export const quoteShipping = quoteDomesticShipping;
export const quoteInternationalShipping = quoteIntlShipping;
export const paymentOptions = resolvePaymentOptions;

export type SettingsIssue =
  | { kind: "SHOP_DELIVERY_NO_PROVINCE"; level: "block" }
  | { kind: "SHOP_DELIVERY_ETA_INVALID"; level: "block" }
  | { kind: "FALLBACK_ETA_INVALID"; level: "block" }
  | { kind: "INTL_ZONE_INVALID"; level: "block"; zone: string }
  | { kind: "PAUSE_INVALID"; level: "block" }
  | { kind: "PARTNER_INCOMPLETE"; level: "warn"; partner: ShippingPartnerCode }
  | { kind: "NO_METHOD"; level: "block" }
  | { kind: "NO_TAILORED_METHOD"; level: "block" }
  | { kind: "BANK_INCOMPLETE"; level: "block" }
  | { kind: "SWIFT_INCOMPLETE"; level: "block" }
  | { kind: "PAYPAL_INCOMPLETE"; level: "block" }
  | { kind: "DEPOSIT_RANGE"; level: "block" }
  | { kind: "COD_BELOW_DEPOSIT"; level: "warn" };

export type PaymentChannel = "domestic" | "international";

/** Kiểm tra tài khoản ngân hàng nội địa (VietQR) đã điền đủ thông tin hợp lệ chưa */
export function isDomesticBankReady(bank: BankAccount): boolean {
  return /^\d{6}$/.test(bank.bankBin) && ACCOUNT_NUMBER_REGEX.test(bank.accountNumber) && Boolean(bank.accountName.trim());
}

/** Kiểm tra có ít nhất một kênh thanh toán quốc tế (SWIFT hoặc PayPal) đang bật và hợp lệ */
export function isInternationalPaymentReady(bank: BankAccount): boolean {
  const { swift, paypal } = bank.international;
  const swiftReady = swift.enabled && SWIFT_REGEX.test(swift.swiftCode.trim()) && isDomesticBankReady(bank);
  const paypalReady = paypal.enabled && Boolean(paypal.account.trim());
  return swiftReady || paypalReady;
}

/**
 * Xác định kênh thanh toán mặc định và danh sách kênh khả dụng theo ngôn ngữ (`locale`) + công tắc Nâng cao:
 * - `vi`: mặc định có Nội địa; bật thêm `internationalPaymentEnabled` (ở Nâng cao) thì có cả 2 loại (Nội địa → Quốc tế).
 * - Quốc tế (`en`, …): mặc định có Quốc tế; bật thêm `domesticPaymentEnabled` (ở Nâng cao) thì có cả 2 loại (Quốc tế → Nội địa).
 */
export function resolvePaymentChannelsForLocale(
  settings: Pick<ShippingPaymentSettings, "bank" | "domesticPaymentEnabled" | "internationalPaymentEnabled">,
  locale: string
): {
  defaultChannel: PaymentChannel;
  availableChannels: PaymentChannel[];
  domesticReady: boolean;
  internationalReady: boolean;
} {
  const domesticReady = (locale === "vi" || settings.domesticPaymentEnabled) && isDomesticBankReady(settings.bank);
  const internationalReady =
    (locale !== "vi" || settings.internationalPaymentEnabled) && isInternationalPaymentReady(settings.bank);
  const preferred: PaymentChannel = locale === "vi" ? "domestic" : "international";
  const secondary: PaymentChannel = preferred === "domestic" ? "international" : "domestic";

  const ordered: PaymentChannel[] = [];
  if ((preferred === "domestic" && domesticReady) || (preferred === "international" && internationalReady)) {
    ordered.push(preferred);
  }
  if ((secondary === "domestic" && domesticReady) || (secondary === "international" && internationalReady)) {
    ordered.push(secondary);
  }

  return {
    defaultChannel: ordered[0] ?? preferred,
    availableChannels: ordered,
    domesticReady,
    internationalReady,
  };
}

/** Kiểm tra cấu hình trước khi lưu — `block` chặn lưu, `warn` chỉ nhắc */
export function settingsIssues(settings: ShippingPaymentSettings): SettingsIssue[] {
  const issues: SettingsIssue[] = [];

  if (settings.shopDelivery.enabled) {
    if (settings.shopDelivery.branches.length > 0) {
      const enabledBranches = settings.shopDelivery.branches.filter((branch) => branch.enabled);
      if (enabledBranches.some((branch) => !branch.provinceCode)) {
        issues.push({ kind: "SHOP_DELIVERY_NO_PROVINCE", level: "block" });
      }
      if (enabledBranches.some((branch) => branch.etaMinDays > branch.etaMaxDays)) {
        issues.push({ kind: "SHOP_DELIVERY_ETA_INVALID", level: "block" });
      }
    } else {
      if (!settings.shopDelivery.provinceCode) issues.push({ kind: "SHOP_DELIVERY_NO_PROVINCE", level: "block" });
      if (settings.shopDelivery.etaMinDays > settings.shopDelivery.etaMaxDays) {
        issues.push({ kind: "SHOP_DELIVERY_ETA_INVALID", level: "block" });
      }
    }
  }
  if (settings.fallbackShipping.etaMinDays > settings.fallbackShipping.etaMaxDays) {
    issues.push({ kind: "FALLBACK_ETA_INVALID", level: "block" });
  }
  if (settings.internationalShippingEnabled) {
    for (const zone of settings.internationalZones) {
      if (!zone.name.trim() || !zone.carrierName.trim() || zone.countryCodes.length === 0 || zone.etaMinDays > zone.etaMaxDays) {
        issues.push({ kind: "INTL_ZONE_INVALID", level: "block", zone: zone.name.trim() || zone.id });
      }
    }
  }
  for (const partner of settings.partners) {
    if (partner.enabled && !isPartnerConfigured(partner)) {
      issues.push({ kind: "PARTNER_INCOMPLETE", level: "warn", partner: partner.code });
    }
  }

  const enabled = new Set(settings.methods.filter((item) => item.enabled).map((item) => item.method));
  if (enabled.size === 0) issues.push({ kind: "NO_METHOD", level: "block" });
  else if (!enabled.has("BANK_TRANSFER") && !enabled.has("DEPOSIT")) issues.push({ kind: "NO_TAILORED_METHOD", level: "block" });
  const usesBank = enabled.has("BANK_TRANSFER") || enabled.has("DEPOSIT");
  const { bank } = settings;
  const domesticReady = isDomesticBankReady(bank);
  const domesticPartiallyFilled =
    Boolean(bank.bankBin || bank.accountNumber || bank.accountName.trim()) && !domesticReady;
  const intlActive = settings.internationalPaymentEnabled;
  const intlReady = intlActive && isInternationalPaymentReady(bank);
  if (
    domesticPartiallyFilled ||
    (intlActive && bank.international.swift.enabled && !domesticReady) ||
    (usesBank && !domesticReady && !intlReady)
  ) {
    issues.push({ kind: "BANK_INCOMPLETE", level: "block" });
  }
  if (intlActive && bank.international.swift.enabled && !SWIFT_REGEX.test(bank.international.swift.swiftCode.trim())) {
    issues.push({ kind: "SWIFT_INCOMPLETE", level: "block" });
  }
  if (intlActive && bank.international.paypal.enabled && !bank.international.paypal.account.trim()) {
    issues.push({ kind: "PAYPAL_INCOMPLETE", level: "block" });
  }
  if (settings.deposit.percent < DEPOSIT_PERCENT_MIN || settings.deposit.percent > DEPOSIT_PERCENT_MAX) issues.push({ kind: "DEPOSIT_RANGE", level: "block" });
  if (
    enabled.has("COD") &&
    settings.cod.maxOrderValue !== null &&
    settings.deposit.requiredAbove !== null &&
    settings.deposit.requiredAbove > settings.cod.maxOrderValue
  )
    issues.push({ kind: "COD_BELOW_DEPOSIT", level: "warn" });
  if (
    settings.deliveryPause !== null &&
    (!settings.deliveryPause.from ||
      !settings.deliveryPause.to ||
      settings.deliveryPause.from > settings.deliveryPause.to)
  ) {
    issues.push({ kind: "PAUSE_INVALID", level: "block" });
  }
  return issues;
}

/** Tên chủ tài khoản: in hoa, bỏ dấu (giống tên hiện trên app ngân hàng) */
export const normalizeAccountName = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trimStart();

/** Chuẩn hóa số tài khoản / Alias ngân hàng: bỏ dấu, in hoa, chỉ giữ chữ cái A-Z và chữ số 0-9 (tối đa 25 ký tự) */
export const normalizeAccountNumber = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 25);

/** Chuẩn hóa mã SWIFT/BIC: in hoa, chỉ giữ chữ cái và số, tối đa 11 ký tự */
export const normalizeSwiftCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);

/** Dựng URL ảnh VietQR chỉ gồm mã QR (`qr_only`) để hiển thị sắc nét và tự render thông tin tài khoản bằng chữ HTML rõ ràng */
export function buildVietQrUrl(
  bank: Pick<BankAccount, "bankBin" | "accountNumber" | "accountName">,
  addInfo: string,
  amount?: number
): string | null {
  if (!/^\d{6}$/.test(bank.bankBin) || !ACCOUNT_NUMBER_REGEX.test(bank.accountNumber)) return null;
  const params = new URLSearchParams({ addInfo });
  if (amount !== undefined && amount > 0) params.set("amount", String(amount));
  if (bank.accountName.trim()) params.set("accountName", bank.accountName.trim());
  return `https://img.vietqr.io/image/${bank.bankBin}-${bank.accountNumber}-qr_only.png?${params.toString()}`;
}

/** Chuẩn hóa link PayPal.me (trả về null nếu người dùng nhập email hoặc không phải link paypal.me) */
export function resolvePaypalMeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("@")) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const handle = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (host !== "paypal.me" || !handle) return null;
    return `https://paypal.me/${handle}`;
  } catch {
    return null;
  }
}

/** Dựng URL ảnh QR trỏ thẳng tới trang PayPal.me để khách quốc tế quét bằng camera điện thoại */
export function buildPaypalQrUrl(rawAccount: string): string | null {
  const paypalUrl = resolvePaypalMeUrl(rawAccount);
  if (!paypalUrl) return null;
  const params = new URLSearchParams({ size: "240x240", margin: "0", data: paypalUrl });
  return `https://api.qrserver.com/v1/create-qr-code/?${params.toString()}`;
}

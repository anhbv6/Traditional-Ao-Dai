import { LOCALES, type Locale } from "@repo/shared";

/** Kiểm tra route yêu cầu phiên storefront sau khi bỏ tiền tố ngôn ngữ. */
export function requiresCustomerSession(path: string): boolean {
  return ["/profile", "/my-orders", "/notifications"].some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

/** Tạo đường dẫn đăng nhập, giữ nguyên đích cần quay lại. */
export function customerLoginPath(destination: string, expired = false): string {
  const params = new URLSearchParams({ redirect: destination });
  if (expired) params.set("expired", "1");
  return "/login?" + params.toString();
}

/** Chỉ nhận đường dẫn storefront nội bộ và giữ nguyên query, fragment. */
export function resolveCustomerLoginRedirect(value: string | string[] | undefined, locale: Locale): string {
  const fallback = `/${locale}`;
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\s]/.test(value)) {
    return fallback;
  }

  const origin = "https://storefront.invalid";
  const url = new URL(value, origin);
  if (url.origin !== origin) return fallback;

  const [first, route] = url.pathname.slice(1).split("/");
  const hasLocale = LOCALES.some((supported) => supported === first);
  const section = hasLocale ? route : first;
  // Từ chối đoạn rỗng hoặc có mã hóa để route đích không đổi sau chuẩn hóa.
  if (hasLocale && section === "" && url.pathname !== "/" + first + "/") return fallback;
  if (section && (!/^[a-zA-Z0-9-]+$/.test(section) ||
    ["admin", "api", "login", "signin", "forgot", "changepassword"].includes(section.toLowerCase()))) {
    return fallback;
  }

  const pathname = hasLocale ? url.pathname : `${fallback}${url.pathname === "/" ? "" : url.pathname}`;
  return `${pathname}${url.search}${url.hash}`;
}

import {
  DEEP_DISCOUNT_PERCENT,
  MAX_HOME_FEATURED_SALES,
  SALE_ENDING_SOON_DAYS,
  SALE_QUOTA_LOW_RATIO,
  SALE_STATES,
  computeSalePrice,
  discountPercent,
  effectiveSaleEnd,
  saleState,
  type SaleState,
} from "@repo/shared/promotions";
import {
  type AdminSaleEvent,
  type SaleCatalogProduct,
  type SaleProductRule,
} from "../types/saleEvents.types";

/*
 * Luật chương trình sale dùng chung từ `@repo/shared/promotions` cho danh sách, màn soạn, Server Action
 * và phần tính giá ở storefront / đặt hàng. Giá sale cuối cùng luôn do server tính lại theo đúng các hàm này.
 */

export const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;

export {
  DEEP_DISCOUNT_PERCENT,
  SALE_ENDING_SOON_DAYS as ENDING_SOON_DAYS,
  SALE_QUOTA_LOW_RATIO as QUOTA_LOW_RATIO,
  MAX_HOME_FEATURED_SALES as MAX_HOME_FEATURED,
  SALE_STATES,
  computeSalePrice,
  discountPercent,
  effectiveSaleEnd as effectiveEnd,
  saleState,
  type SaleState,
};

type ScopeInput = Pick<AdminSaleEvent, "scope" | "scopeIds" | "excludeCustom" | "excludedProductIds">;

/** Sản phẩm thuộc phạm vi (chưa trừ danh sách loại) — chỉ sản phẩm đang bán */
export function productsInScope(event: Pick<ScopeInput, "scope" | "scopeIds">, products: SaleCatalogProduct[]): SaleCatalogProduct[] {
  const ids = new Set(event.scopeIds);
  return products.filter((product) => {
    if (!product.isActive) return false;
    switch (event.scope) {
      case "ALL":
        return true;
      case "COLLECTIONS":
        return product.collectionIds.some((id) => ids.has(id));
      case "CATEGORIES":
        return ids.has(product.categoryId);
      case "PRODUCTS":
        return ids.has(product.id);
    }
  });
}

/** Lý do một sản phẩm trong phạm vi không được giảm */
export type ExclusionReason = "CUSTOM" | "MANUAL" | null;

export function exclusionReason(product: SaleCatalogProduct, event: Pick<ScopeInput, "excludeCustom" | "excludedProductIds">): ExclusionReason {
  if (event.excludedProductIds.includes(product.id)) return "MANUAL";
  if (event.excludeCustom && product.saleMode === "CUSTOM") return "CUSTOM";
  return null;
}

/** Sản phẩm thực sự được giảm giá */
export function appliedProducts(event: ScopeInput, products: SaleCatalogProduct[]): SaleCatalogProduct[] {
  return productsInScope(event, products).filter((product) => exclusionReason(product, event) === null);
}

const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) => aStart < bEnd && bStart < aEnd;

/**
 * Sản phẩm trùng với chương trình khác trong cùng khoảng thời gian (bỏ nháp / đã kết thúc).
 * Storefront chỉ áp MỘT giá sale — giá thấp nhất cho khách — nên trùng lặp là điều cần biết, không phải lỗi chặn.
 */
export function findConflicts(
  event: ScopeInput & Pick<AdminSaleEvent, "id" | "startAt" | "endAt">,
  others: AdminSaleEvent[],
  products: SaleCatalogProduct[],
  now: string
): Map<string, AdminSaleEvent[]> {
  const mine = new Set(appliedProducts(event, products).map((product) => product.id));
  const result = new Map<string, AdminSaleEvent[]>();
  for (const other of others) {
    if (other.id === event.id) continue;
    const state = saleState(other, now);
    if (state === "DRAFT" || state === "ENDED") continue;
    if (!overlaps(event.startAt, event.endAt, other.startAt, effectiveSaleEnd(other))) continue;
    for (const product of appliedProducts(other, products)) {
      if (!mine.has(product.id)) continue;
      result.set(product.id, [...(result.get(product.id) ?? []), other]);
    }
  }
  return result;
}

/** Suất còn lại của một sản phẩm (null = không giới hạn) */
export const quotaLeft = (rule: SaleProductRule | undefined) =>
  rule?.quota == null ? null : Math.max(0, rule.quota - rule.sold);

/** YYYY-MM-DD và HH:mm theo giờ tiệm */
export function toShopParts(iso: string): { day: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SHOP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** Ghép ngày + giờ theo giờ tiệm (+07:00) thành ISO */
export function shopPartsToIso(day: string, time: string): string {
  return new Date(`${day}T${time || "00:00"}:00+07:00`).toISOString();
}

export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

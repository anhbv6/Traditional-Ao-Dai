import { type CheckoutWard, type OrderQuoteDto, type PublicShippingPayment } from "@repo/shared/shipping-payment";
import { type PlaceOrderPayload } from "@/features/orders";
import { apiClient } from "@/lib/api-client";

export type CheckoutDestination = Pick<PlaceOrderPayload, "shipping" | "pickupLocationId">;

export interface CheckoutSavedAddress {
  id: string;
  label?: string | null;
  receiverName: string;
  receiverPhone: string;
  addressLine: string;
  provinceCode?: string | null;
  provinceName?: string | null;
  wardCode?: string | null;
  wardName?: string | null;
  isDefault: boolean;
}

export async function getCheckoutShippingPayment(signal: AbortSignal): Promise<PublicShippingPayment> {
  const result = await apiClient.get<{ data: { shippingPayment: PublicShippingPayment } }>("/api/cms/settings", {
    skipAuth: true,
    signal,
  });
  return result.data.shippingPayment;
}

export async function getCheckoutWards(provinceCode: string, signal: AbortSignal): Promise<CheckoutWard[]> {
  const result = await apiClient.get<{ data: CheckoutWard[] }>(
    `/api/orders/shipping/wards/${encodeURIComponent(provinceCode)}`,
    { skipAuth: true, signal }
  );
  return result.data;
}

export async function getCheckoutSavedAddresses(signal: AbortSignal): Promise<CheckoutSavedAddress[]> {
  const result = await apiClient.get<{ data: CheckoutSavedAddress[] }>("/api/user/addresses", { signal });
  return result.data ?? [];
}

export async function quoteCheckout(
  payload: CheckoutDestination & { phone: string; email: string; voucherCode?: string; items: PlaceOrderPayload["items"] }
): Promise<OrderQuoteDto> {
  const result = await apiClient.post<{ data: OrderQuoteDto }>("/api/orders/quote", payload);
  return result.data;
}

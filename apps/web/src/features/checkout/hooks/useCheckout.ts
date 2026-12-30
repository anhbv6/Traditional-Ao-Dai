"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useLenis } from "lenis/react";
import { type Locale } from "@repo/shared";
import {
  DEPOSIT_PERCENT_DEFAULT,
  computePrepayAmount,
  type PaymentMethod,
} from "@repo/shared/orders";
import { type OrderQuoteDto } from "@repo/shared/shipping-payment";
import { normalizeVoucherCode } from "@repo/shared/promotions";
import { calculateCartTotals, useCartHydrated, useCartStore } from "@/features/cart";
import { customerQueryKey, useAuthStore } from "@/features/auth";
import { clearMeasurementDraft } from "@/features/bespoke";
import { placeOrderApi, type PlaceOrderPayload } from "@/features/orders";
import { useNotify } from "@/hooks/useNotify";
import { extractErrorMessage } from "@/lib/messages";
import { useRouter } from "@/i18n/routing";
import {
  getCheckoutSavedAddresses,
  getCheckoutShippingPayment,
  quoteCheckout,
  type CheckoutDestination,
} from "../api/checkout.api";
import { shippingSchema } from "../validations/checkout.validation";
import { CHECKOUT_STEPS, type CartItem, type CheckoutStep, type ShippingData, type ShippingFormInput } from "../types/checkout.types";

const EMPTY_SHIPPING: ShippingFormInput = {
  fullName: "",
  phone: "",
  email: "",
  pickupLocationId: "",
  provinceCode: "",
  province: "",
  wardCode: "",
  ward: "",
  address: "",
  notes: "",
};

/** Dòng giỏ → dòng gửi API. Chỉ gửi định danh + số đo; giá do server tính lại */
function toOrderLine(item: CartItem): PlaceOrderPayload["items"][number] {
  return {
    productSlug: item.slug,
    size: item.size,
    color: item.color,
    quantity: item.quantity,
    measurements: item.measurementValues && Object.keys(item.measurementValues).length > 0 ? item.measurementValues : undefined,
    customNote: item.customNote?.trim() || undefined,
    bespoke: item.bespoke,
  };
}

/**
 * Luồng thanh toán 3 bước: Giao hàng → Thanh toán → Xác nhận → trang cảm ơn.
 * - Đơn có món may đo: KHÔNG có COD 100% — chọn cọc 30–50% (còn lại COD) hoặc chuyển khoản toàn bộ qua VietQR.
 * - Tiền hiển thị ở client chỉ để xem trước; API tính lại toàn bộ khi đặt. Mã giảm giá demo của giỏ không được áp khi đặt online.
 * - Đặt xong: xoá giỏ + nháp số đo rồi chuyển sang `/checkout/thank-you?token=…` (F5 vẫn xem lại được đơn).
 */
export function useCheckout() {
  const t = useTranslations("CheckoutPage");
  const locale = useLocale() as Locale;
  const lenis = useLenis();
  const router = useRouter();
  const notify = useNotify();
  const allCartItems = useCartStore((state) => state.items);
  const selectedIds = useCartStore((state) => state.selectedIds);
  const cartItems = useMemo(
    () => allCartItems.filter((item) => selectedIds.includes(item.id)),
    [allCartItems, selectedIds]
  );
  const cartDiscount = useCartStore((state) => state.discount);
  const isLoaded = useCartHydrated();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const isAuthenticated = Boolean(user && accessToken);

  const [savedStep, setStep] = useState<CheckoutStep>("shipping");
  /** Bước xa nhất đã mở khoá — các bước trước đó bấm quay lại được trên thanh tiến trình */
  const [maxStepIndex, setMaxStepIndex] = useState(0);
  /** Hướng đổi bước gần nhất: 1 = tiến, -1 = lùi — khung bước trượt vào từ phía tương ứng */
  const [direction, setDirection] = useState<1 | -1>(1);
  const [draft, setDraft] = useState<{ shipping: ShippingData; quote: OrderQuoteDto; cartItems: CartItem[]; destination: CheckoutDestination } | null>(null);
  const [selectedMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [depositPercent, setDepositPercent] = useState(DEPOSIT_PERCENT_DEFAULT);
  const configQuery = useQuery({
    queryKey: ["checkout", "shipping-payment"],
    queryFn: ({ signal }) => getCheckoutShippingPayment(signal),
    staleTime: 30_000,
  });
  const savedAddressesQuery = useQuery({
    queryKey: customerQueryKey(user?.id, "checkout-addresses"),
    queryFn: ({ signal }) => getCheckoutSavedAddresses(signal),
    enabled: isAuthenticated,
    staleTime: 60_000,
  });

  const shippingForm = useForm<ShippingFormInput, unknown, ShippingData>({
    resolver: zodResolver(shippingSchema),
    /* Kiểm tra khi rời ô lần đầu, sau đó kiểm tra lại theo từng lần gõ */
    mode: "onTouched",
    defaultValues: {
      ...EMPTY_SHIPPING,
      fullName: user?.name ?? "",
      phone: user?.phone ?? "",
      email: user?.email ?? "",
    },
  });

  const current = draft?.cartItems === cartItems ? draft : null;
  const quote = current?.quote;
  const shipping = current?.shipping ?? null;
  const step = current ? savedStep : "shipping";
  const estimated = calculateCartTotals(cartItems, null);
  const totals = quote
    ? { ...estimated, subtotal: quote.subtotal, discountAmount: quote.discountAmount, shippingCost: quote.shippingFee, total: quote.total }
    : { ...estimated, shippingCost: 0, total: estimated.subtotal };
  const paymentOptions = quote?.paymentOptions ?? [];
  const paymentMethod = paymentOptions.some(({ method }) => method === selectedMethod)
    ? selectedMethod
    : paymentOptions[0]?.method ?? null;
  const prepayAmount = paymentMethod ? computePrepayAmount(totals.total, paymentMethod, depositPercent) : 0;

  const scrollToTop = () => {
    if (lenis) lenis.scrollTo(0, { duration: 0.8 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const moveTo = (next: CheckoutStep) => {
    if (next === step) return;
    setDirection(CHECKOUT_STEPS.indexOf(next) > CHECKOUT_STEPS.indexOf(step) ? 1 : -1);
    setStep(next);
    scrollToTop();
  };

  const goToStep = (next: CheckoutStep) => {
    if (next !== "shipping" && (!current || !paymentMethod)) return;
    if (CHECKOUT_STEPS.indexOf(next) > maxStepIndex) return;
    if (next === "shipping") {
      setDraft(null);
      setMaxStepIndex(0);
    }
    moveTo(next);
  };

  const unlockAndGo = (next: CheckoutStep) => {
    setMaxStepIndex((value) => Math.max(value, CHECKOUT_STEPS.indexOf(next)));
    moveTo(next);
  };

  const quoteMutation = useMutation({
    mutationFn: async (data: ShippingData) => {
      const destination: CheckoutDestination = data.pickupLocationId
        ? { pickupLocationId: data.pickupLocationId }
        : { shipping: { province: data.province, provinceCode: data.provinceCode, district: "", ward: data.ward, wardCode: data.wardCode ? Number(data.wardCode) : undefined, addressLine: data.address } };
      const voucherCode = normalizeVoucherCode(data.voucherCode ?? cartDiscount?.code ?? "") || undefined;
      const quote = await quoteCheckout({ ...destination, phone: data.phone, email: data.email, voucherCode, items: cartItems.map(toOrderLine) });
      return { shipping: { ...data, voucherCode }, quote, cartItems, destination };
    },
    onSuccess: (result) => {
      setDraft(result);
      setDepositPercent(result.quote.depositPercent);
      setMaxStepIndex(1);
      moveTo("payment");
    },
    onError: (error) => {
      notify.error(error, "ORDER_QUOTE_FAILED");
      const key = extractErrorMessage(error);
      if (key === "ORDER_PICKUP_UNAVAILABLE") shippingForm.setValue("pickupLocationId", "");
      if (key === "ORDER_PICKUP_UNAVAILABLE" || key === "ORDER_DELIVERY_PAUSED") void configQuery.refetch();
    },
  });

  const submitShipping = shippingForm.handleSubmit((data) => {
    if (!quoteMutation.isPending) quoteMutation.mutate(data);
  });

  const submitPayment = () => {
    if (paymentMethod) unlockAndGo("review");
  };

  const placeMutation = useMutation({
    mutationFn: ({ order, method }: { order: NonNullable<typeof current>; method: PaymentMethod }) =>
      placeOrderApi({
        customer: { fullName: order.shipping.fullName, phone: order.shipping.phone, email: order.shipping.email },
        ...order.destination,
        expectedTotal: order.quote.total,
        voucherCode: order.shipping.voucherCode,
        note: order.shipping.notes || undefined,
        items: order.cartItems.map(toOrderLine),
        paymentMethod: method,
        depositPercent: method === "DEPOSIT" ? depositPercent : undefined,
        locale,
      }),
    onSuccess: ({ accessToken }, { order }) => {
      useCartStore.getState().removeItems(order.cartItems.map((item) => item.id));
      clearMeasurementDraft();
      router.replace({ pathname: "/checkout/thank-you", query: { token: accessToken } });
    },
    onError: (error) => {
      notify.error(error, "ORDER_CREATE_FAILED");
      const key = extractErrorMessage(error);
      if (key === "ORDER_PICKUP_UNAVAILABLE") shippingForm.setValue("pickupLocationId", "");
      if (["ORDER_QUOTE_CHANGED", "ORDER_PAYMENT_METHOD_INVALID", "ORDER_DELIVERY_PAUSED", "ORDER_PICKUP_UNAVAILABLE"].includes(key)) {
        setDraft(null);
        setMaxStepIndex(0);
        void configQuery.refetch();
        moveTo("shipping");
      }
    },
  });

  const placeOrder = () => {
    if (!current || !paymentMethod || placeMutation.isPending || placeMutation.isSuccess) return;
    placeMutation.mutate({ order: current, method: paymentMethod });
  };

  const clearSavedVoucher = () => {
    useCartStore.getState().applyDiscount(null);
  };

  return {
    t,
    locale,
    isLoaded,
    cartItems,
    totals,
    savedVoucherCode: cartDiscount?.code,
    clearSavedVoucher,
    hasCustomItems: quote?.hasTailored ?? false,
    quote,
    paymentOptions,
    shippingConfig: configQuery.data,
    savedAddresses: savedAddressesQuery.data ?? [],
    isQuoting: quoteMutation.isPending,
    step,
    direction,
    maxStepIndex: current ? maxStepIndex : 0,
    goToStep,
    shippingForm,
    shipping,
    submitShipping,
    paymentMethod,
    setPaymentMethod,
    depositPercent,
    setDepositPercent,
    prepayAmount,
    submitPayment,
    isPlacing: placeMutation.isPending || placeMutation.isSuccess,
    placeOrder,
  };
}
export default useCheckout;

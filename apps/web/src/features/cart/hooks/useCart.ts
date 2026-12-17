"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { type Locale } from "@repo/shared";
import { normalizeVoucherCode, VOUCHER_CODE_REGEX } from "@repo/shared/promotions";
import { useCartHydrated, useCartStore } from "../store/cartStore";
import { calculateCartTotals } from "../utils/pricing";
import { useCartUndo } from "./useCartUndo";

export function useCart() {
  const t = useTranslations("CartPage");
  const locale = useLocale() as Locale;
  const isLoaded = useCartHydrated();
  const cartItems = useCartStore((state) => state.items);
  const activeDiscount = useCartStore((state) => state.discount);
  const { updateQuantity, applyDiscount } = useCartStore.getState();
  const { removeWithUndo, clearWithUndo } = useCartUndo();

  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  // Xóa dòng / xóa cả giỏ đều hiện thông báo có "Hoàn tác" (useCartUndo)
  const handleClearAll = () => {
    clearWithUndo();
    setPromoCode("");
    setPromoError(null);
  };

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError(null);

    if (!promoCode.trim()) {
      setPromoError(t("promo.required"));
      return;
    }

    const code = normalizeVoucherCode(promoCode);
    if (!VOUCHER_CODE_REGEX.test(code)) {
      setPromoError(t("promo.invalid"));
      return;
    }

    applyDiscount({ code, type: "pending", value: 0 });
    setPromoCode("");
  };

  const handleRemovePromo = () => {
    applyDiscount(null);
    setPromoError(null);
  };

  const promoDescription = activeDiscount ? t("promo.pendingValidation") : null;
  const estimated = calculateCartTotals(cartItems, null);
  const totals = { ...estimated, shippingCost: 0, total: estimated.subtotal };

  return {
    t,
    locale,
    isLoaded,
    cartItems,
    totals,
    hasCustomItems: cartItems.some((item) => item.measurements),
    promoCode,
    setPromoCode: (value: string) => {
      setPromoCode(value);
      if (promoError) setPromoError(null);
    },
    promoError,
    activeDiscount,
    promoDescription,
    handleApplyPromo,
    handleRemovePromo,
    handleQuantityChange: updateQuantity,
    handleRemoveItem: removeWithUndo,
    handleClearAll,
  };
}

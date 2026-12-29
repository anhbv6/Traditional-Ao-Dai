"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { type Locale } from "@repo/shared";
import { type CatalogProduct } from "@repo/shared/catalog";
import { normalizeVoucherCode, VOUCHER_CODE_REGEX } from "@repo/shared/promotions";
import { useCartHydrated, useCartStore } from "../store/cartStore";
import { type ResolvedCartItem } from "../types/cart.types";
import { calculateCartTotals, isCustomCartItem } from "../utils/pricing";
import { useCartUndo } from "./useCartUndo";

interface UseCartOptions {
  /** Catalog công khai từ server để đồng bộ tên theo ngôn ngữ và phát hiện sản phẩm hết hàng / ngừng bán */
  catalogProducts?: CatalogProduct[] | null;
}

export function useCart({ catalogProducts = null }: UseCartOptions = {}) {
  const t = useTranslations("CartPage");
  const locale = useLocale() as Locale;
  const isLoaded = useCartHydrated();
  const rawItems = useCartStore((state) => state.items);
  const selectedIds = useCartStore((state) => state.selectedIds);
  const activeDiscount = useCartStore((state) => state.discount);
  const { updateQuantity, removeItems, toggleSelect, setSelectedIds, applyDiscount } = useCartStore.getState();
  const { removeWithUndo, clearWithUndo } = useCartUndo();

  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);

  const catalogBySlug = useMemo(() => {
    if (!catalogProducts) return null;
    return new Map(catalogProducts.map((product) => [product.slug, product]));
  }, [catalogProducts]);

  // Đối chiếu từng dòng với catalog thật (giữ nguyên giá đã chọn của biến thể / bigsize)
  const cartItems = useMemo<ResolvedCartItem[]>(() => {
    return rawItems.map((item) => {
      const baseCustom = isCustomCartItem(item);
      if (item.bespoke || !catalogBySlug) {
        return {
          ...item,
          isCustom: baseCustom,
          isUnavailable: false,
          isOutOfStock: false,
        };
      }

      const live = catalogBySlug.get(item.slug);
      if (!live) {
        return {
          ...item,
          isCustom: baseCustom,
          isUnavailable: true,
          isOutOfStock: false,
        };
      }

      const isCustom = baseCustom || live.saleMode === "CUSTOM";
      const isOutOfStock = !isCustom && !live.available;

      return {
        ...item,
        name: live.name[locale] || item.name,
        image: item.image || live.images[0] || "/logo.png",
        isCustom,
        isUnavailable: false,
        isOutOfStock,
      };
    });
  }, [rawItems, catalogBySlug, locale]);

  const blockingItems = useMemo(
    () => cartItems.filter((item) => item.isUnavailable || item.isOutOfStock),
    [cartItems]
  );

  const purchasableItems = useMemo(
    () => cartItems.filter((item) => !item.isUnavailable && !item.isOutOfStock),
    [cartItems]
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  // Chỉ các món khả dụng ĐÃ TICK CHỌN mới tính vào tổng tiền và đi thanh toán
  const selectedItems = useMemo(
    () => purchasableItems.filter((item) => selectedSet.has(item.id)),
    [purchasableItems, selectedSet]
  );

  const allSelected = purchasableItems.length > 0 && selectedItems.length === purchasableItems.length;
  const someSelected = selectedItems.length > 0 && !allSelected;

  const toggleSelectItem = (id: string) => {
    const target = cartItems.find((item) => item.id === id);
    if (!target || target.isUnavailable || target.isOutOfStock) return;
    toggleSelect(id);
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(purchasableItems.map((item) => item.id));
  };

  /** Đảm bảo loại bỏ mọi id sản phẩm hết hàng / ngừng bán ra khỏi `selectedIds` trước khi chuyển sang Checkout */
  const syncSelectionForCheckout = () => {
    setSelectedIds(selectedItems.map((item) => item.id));
  };

  const handleClearAll = () => {
    clearWithUndo();
    setPromoCode("");
    setPromoError(null);
  };

  const handleRemoveBlockingItems = () => {
    removeItems(blockingItems.map((item) => item.id));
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
  const estimated = calculateCartTotals(selectedItems, null);
  const totals = { ...estimated, shippingCost: 0, total: estimated.subtotal };

  return {
    t,
    locale,
    isLoaded,
    cartItems,
    purchasableCount: purchasableItems.length,
    blockingCount: blockingItems.length,
    selectedSet,
    selectedCount: selectedItems.length,
    allSelected,
    someSelected,
    toggleSelectItem,
    toggleSelectAll,
    syncSelectionForCheckout,
    totals,
    hasCustomItems: selectedItems.some((item) => item.isCustom),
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
    handleRemoveBlockingItems,
    handleClearAll,
  };
}

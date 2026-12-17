"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ORDER_MEASUREMENT_KEYS, type OrderMeasurements } from "@repo/shared/orders";
import { useCartStore } from "@/features/cart";
import { useIsWishlisted, useWishlistUndo } from "@/features/wishlist";
import { showToast } from "@/components/ui/toast";
import { type DisplayProduct } from "../types/products.types";
import { type MeasurementField } from "../data/detailMockProduct";

export function useProductDetail(
  product: DisplayProduct,
  galleryImages: string[],
  measurementFields: MeasurementField[] = []
) {
  const t = useTranslations('Product');
  const { toggleWithUndo } = useWishlistUndo();
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const initialVariant = product.variants?.find((variant) => variant.available) ?? product.variants?.[0];
  const [selectedColor, setSelectedColor] = useState(initialVariant?.color || product.colors[0]?.name || '');
  const [selectedSize, setSelectedSize] = useState(initialVariant?.size || product.sizes[0] || '');
  const [quantity, setQuantity] = useState(1);
  const isWishlisted = useIsWishlisted(product.slug);
  const [customMeasurements, setCustomMeasurements] = useState<Record<string, string>>({});

  const handleInputChange = (fieldKey: string, value: string) => {
    setCustomMeasurements((prev) => ({
      ...prev,
      [fieldKey]: value,
    }));
  };

  const onColorSelect = (colorName: string, imageSrc?: string) => {
    setSelectedColor(colorName);
    if (product.variants) {
      const variants = product.variants.filter((item) => !item.color || item.color === colorName);
      if (!variants.some((item) => item.size === selectedSize && item.available)) {
        setSelectedSize((variants.find((item) => item.available) ?? variants[0])?.size ?? '');
      }
    }
    if (imageSrc) {
      const imgIdx = galleryImages.indexOf(imageSrc);
      if (imgIdx !== -1) {
        setActiveImageIndex(imgIdx);
      }
    }
  };

  const onWishlistToggle = () => {
    toggleWithUndo({
      slug: product.slug,
      name: product.name,
      image: product.imageSrc,
      price: product.priceValue,
      originalPrice: product.originalPriceValue,
      subline: product.material,
      purchaseType: product.purchaseType === "custom" ? "custom" : "ready",
    });
  };

  const isCustomSize = /may đo|custom/i.test(selectedSize);
  const bySize = product.variants?.filter((item) => item.size === selectedSize);
  const variant = bySize?.find((item) => item.color === selectedColor) ?? bySize?.find((item) => !item.color);
  const canPurchase = product.variants ? Boolean(variant?.available) : true;
  const selectableSizes = product.variants ? [...new Set(product.variants.filter((item) => !item.color || item.color === selectedColor).map((item) => item.size))] : product.sizes;
  const selectedPrice = variant ?? product.sizePrices?.[selectedSize] ?? {
    price: product.priceValue,
    originalPrice: product.originalPriceValue,
  };

  /**
   * Thêm biến thể đang chọn vào giỏ (màu + size + số lượng; size may đo kèm số đo).
   * Số đo bắt buộc phải điền đủ và là số dương — thiếu thì báo lỗi, không thêm.
   * Trả về `true` khi đã thêm (để giao diện chạy hiệu ứng "bay vào giỏ").
   */
  const handleAddToCart = (): boolean => {
    if (!canPurchase) return false;
    let measurements: Record<string, string> | undefined;
    let measurementValues: OrderMeasurements | undefined;

    if (isCustomSize && measurementFields.length > 0) {
      const missing = measurementFields.some((field) => {
        const value = Number(customMeasurements[field.field_key]);
        return field.required && !(value > 0);
      });
      if (missing) {
        showToast.error(t('details.measurementsRequired'));
        return false;
      }
      measurements = Object.fromEntries(
        measurementFields
          .filter((field) => Number(customMeasurements[field.field_key]) > 0)
          .map((field) => [field.label, customMeasurements[field.field_key]])
      );
      // Bản cấu trúc gửi API: chỉ các số đo đơn hàng lưu được (khóa ORDER_MEASUREMENT_KEYS)
      measurementValues = Object.fromEntries(
        measurementFields
          .filter((field) => (ORDER_MEASUREMENT_KEYS as readonly string[]).includes(field.field_key))
          .filter((field) => Number(customMeasurements[field.field_key]) > 0)
          .map((field) => [field.field_key, Number(customMeasurements[field.field_key])])
      );
    }

    const colorImage = product.colors.find((color) => color.name === selectedColor)?.imageSrc;

    useCartStore.getState().addItem({
      name: product.name,
      slug: product.slug,
      image: colorImage || product.imageSrc,
      price: selectedPrice.price,
      originalPrice: selectedPrice.originalPrice,
      size: selectedSize,
      color: product.variants ? variant?.color ?? undefined : selectedColor || undefined,
      measurements,
      measurementValues,
      quantity,
    });

    showToast.success(
      t('cartAdded'),
      [product.name, selectedColor, `${t('sizeLabel')} ${selectedSize}`, `×${quantity}`].filter(Boolean).join(' · ')
    );
    return true;
  };

  return {
    activeImageIndex,
    setActiveImageIndex,
    selectedColor,
    setSelectedColor,
    onColorSelect,
    selectedSize,
    setSelectedSize,
    quantity,
    setQuantity,
    isWishlisted,
    onWishlistToggle,
    customMeasurements,
    onCustomMeasurementChange: handleInputChange,
    selectedPrice,
    canPurchase,
    selectableSizes,
    onAddToCart: handleAddToCart,
  };
}

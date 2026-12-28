'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { Maximize2, Ruler, Scissors, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Rating, RoundedStar } from '@smastrom/react-rating';
import '@smastrom/react-rating/style.css';
import { formatVnd } from '@repo/shared';

import { QuantitySelector } from '@/components/shared/QuantitySelector';
import { ActionButton } from '@/components/shared/ActionButton';
import { cn } from '@/lib/utils';
import { MAX_LINE_QUANTITY } from '@/features/cart';
import { type DisplayProduct } from '../../types/products.types';

interface ProductInfoProps {
  product: DisplayProduct;
  locale: 'vi' | 'en';
  selectedColor: string;
  onColorSelect: (colorName: string, imageSrc?: string) => void;
  selectedSize: string;
  onSizeSelect: (size: string) => void;
  quantity?: number;
  onQuantityChange?: (qty: number) => void;
  /** Trả về `true` khi đã thêm vào giỏ (hàng có sẵn) */
  onAddToCart?: () => boolean;
  /** Mua ngay (chỉ hàng có sẵn): thêm vào giỏ và chuyển sang thanh toán */
  onBuyNow?: () => void;
  /** Mở drawer đặt may nhanh (chỉ hàng may đo) */
  onCustomTailor?: () => void;
  /** Mở hộp thoại bảng kích thước phóng to đầy đủ */
  onOpenSizeGuide?: () => void;
  /** Bảng kích thước hiển thị trực tiếp trong phần nội dung sản phẩm */
  inlineSizeGuide?: React.ReactNode;
  /** Ẩn thông số & đặc tính trong cột chính (khi đã chuyển sang thẻ giấy note ghim bên phải) */
  hideSpecs?: boolean;
  /** Giá của size đang chọn (VND) */
  selectedPrice: { price: number; originalPrice?: number };
  canPurchase?: boolean;
  selectableSizes?: string[];
  /** Ảnh đại diện cho thanh mua nhanh trên mobile */
  currentImageSrc?: string;
  /** Bấm số lượt đánh giá -> cuộn xuống phần đánh giá bên dưới */
  onShowReviews?: () => void;
  /** Chế độ xem trước: ẩn hàng nút mua, tối ưu hiển thị trong dialog */
  previewMode?: boolean;
  /** Thu nhỏ nhẹ typography và khoảng cách khi nằm trong dialog */
  compact?: boolean;
}

const EASE = [0.22, 1, 0.36, 1] as const;

const ratingStyles = {
  itemShapes: RoundedStar,
  activeFillColor: '#ff9e00',
  inactiveFillColor: '#ffeed6',
};

/** Các khối thông tin hiện lần lượt từ trên xuống khi vào trang */
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

export default function ProductInfo({
  product,
  selectedColor,
  onColorSelect,
  selectedSize,
  onSizeSelect,
  quantity = 1,
  onQuantityChange,
  onAddToCart,
  onBuyNow,
  onCustomTailor,
  onOpenSizeGuide,
  inlineSizeGuide,
  hideSpecs = false,
  selectedPrice,
  canPurchase = true,
  selectableSizes = product.sizes,
  locale,
  currentImageSrc = '',
  onShowReviews,
  previewMode = false,
  compact = false,
}: ProductInfoProps) {
  const t = useTranslations('Product');
  const actionRowRef = useRef<HTMLDivElement>(null);
  // Hàng nút mua đã cuộn QUA phía trên màn hình -> hiện thanh mua nhanh dính đáy (mobile).
  const [isPastActionRow, setIsPastActionRow] = useState(false);

  useEffect(() => {
    if (previewMode) return;
    const element = actionRowRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      setIsPastActionRow(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [previewMode]);

  const isCustomProduct = product.purchaseType === 'custom';
  const priceText = product.variants || product.sizePrices ? formatVnd(selectedPrice.price, locale) : product.price;
  const originalPriceText = product.variants || product.sizePrices
    ? selectedPrice.originalPrice
      ? formatVnd(selectedPrice.originalPrice, locale)
      : null
    : product.originalPrice ?? null;

  const handleAddToCart = () => {
    onAddToCart?.();
  };

  const optionGroupCount =
    Number(product.colors.length > 0) +
    Number(selectableSizes.length > 0) +
    Number(!previewMode && !isCustomProduct);

  return (
    <div className="flex h-full min-w-0 flex-col justify-between gap-6">
      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className={cn("flex flex-1 flex-col", !compact && "justify-between gap-5")}
      >
        {/* Nhóm 1: Tiêu đề, đánh giá, giá & mô tả */}
        <div>
          <motion.div variants={rise} className="flex items-start justify-between gap-4">
            <h1
              className={cn(
                "font-semibold leading-tight text-[var(--primary-ink)]",
                compact ? "text-[1.25rem] sm:text-[1.375rem]" : "text-[1.625rem] sm:text-[1.875rem] xl:text-[2.125rem]"
              )}
            >
              {product.name}
            </h1>
            {/* Chỉ hiển thị nhãn khi hết hàng, bỏ nhãn "Còn hàng" cho thoáng */}
            {!canPurchase ? (
              <span
                className={cn(
                  "mt-0.5 shrink-0 px-2.5 py-1 text-[11px] font-semibold",
                  compact
                    ? "rounded-md border border-[#E8DFD8] bg-[#F3ECE7] font-medium text-[var(--destructive)]"
                    : "bg-[var(--destructive)]/10 text-[var(--destructive)]"
                )}
              >
                {t('details.outOfStock')}
              </span>
            ) : null}
          </motion.div>

          {/* Chỉ hiện mô tả ngắn nếu khác với mô tả chi tiết */}
          {product.description && product.longDescription && product.description !== product.longDescription ? (
            <motion.p variants={rise} className={cn("text-[var(--text-light)]", compact ? "mt-1 text-[13px]" : "mt-1.5 text-sm")}>
              {product.description}
            </motion.p>
          ) : null}

          <motion.div variants={rise} className={cn("flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-light)]", compact ? "mt-1.5" : "mt-2.5")}>
            <Rating style={{ maxWidth: 78 }} value={parseFloat(product.rating) || 0} itemStyles={ratingStyles} readOnly />
            <span className="font-semibold text-[var(--text-main)]">{product.rating}</span>
            {onShowReviews && !previewMode ? (
              <button
                type="button"
                onClick={onShowReviews}
                className="cursor-pointer underline-offset-4 transition-colors hover:text-[var(--primary-ink)] hover:underline"
              >
                ({product.reviewCount})
              </button>
            ) : (
              <span>({product.reviewCount})</span>
            )}
          </motion.div>

          {/* Giá: đổi size có giá khác -> giá mới "lăn" lên */}
          <motion.div variants={rise} className={cn("flex h-9 items-baseline gap-3 overflow-hidden", compact ? "mt-2" : "mt-3")} aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={priceText}
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '-100%', opacity: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className={cn("font-semibold text-[var(--primary-ink)]", compact ? "text-[1.25rem]/8" : "text-[1.5rem]/9")}
              >
                {priceText}
              </motion.span>
              {originalPriceText ? (
                <motion.span
                  key={`o-${originalPriceText}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-sm text-[var(--text-light)]/70 line-through"
                >
                  {originalPriceText}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </motion.div>

          {product.longDescription || product.description ? (
            <motion.p variants={rise} className={cn("max-w-3xl text-[var(--text-main)]/90", compact ? "mt-2 text-[13px] leading-relaxed text-[#5C4D52]" : "mt-3.5 text-sm leading-7")}>
              {product.longDescription || product.description}
            </motion.p>
          ) : null}
        </div>

        {/* Nhóm 2: Bảng kích thước đặt trực tiếp tại chỗ */}
        {inlineSizeGuide ? (
          <motion.div variants={rise}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="font-(family-name:--font-lora) text-[13px] font-semibold text-(--text-main)">
                {t('details.sizeGuide')}
              </h2>
              {onOpenSizeGuide ? (
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-(--primary-ink) transition-opacity hover:opacity-75"
                >
                  <Maximize2 size={12} strokeWidth={1.8} />
                  <span>{t('details.expandSizeGuide')}</span>
                </button>
              ) : null}
            </div>
            <div className="scrollbar-brand max-h-[250px] overflow-y-auto">{inlineSizeGuide}</div>
          </motion.div>
        ) : null}

        {/* Thông số cơ bản & đặc tính thiết kế (giữ lại cho chế độ preview khi không có thẻ note bên phải) */}
        {!hideSpecs ? (
          <>
            <motion.dl
              variants={rise}
              className={cn(
                "grid grid-cols-2 gap-x-6 gap-y-1.5 text-[var(--text-light)]",
                compact
                  ? "mt-3.5 rounded-xl border border-[#E8DFD8] bg-[#F7F2EE]/70 p-3 text-[12px]"
                  : "mt-4 text-[13px]"
              )}
            >
              <div>
                <dt className="inline font-medium text-[var(--text-main)]">{t('details.sku')}:</dt>{" "}
                <dd className="inline font-mono">{product.sku || product.id}</dd>
              </div>
              <div>
                <dt className="inline font-medium text-[var(--text-main)]">{t('details.category')}:</dt>{" "}
                <dd className="inline">{product.category}</dd>
              </div>
              <div>
                <dt className="inline font-medium text-[var(--text-main)]">{t('materialLabel')}:</dt>{" "}
                <dd className="inline">{product.material}</dd>
              </div>
              <div>
                <dt className="inline font-medium text-[var(--text-main)]">{t('purchaseTypeLabel')}:</dt>{" "}
                <dd className="inline">{t(`purchaseTypes.${product.purchaseType}`)}</dd>
              </div>
            </motion.dl>

            {product.attributes && product.attributes.length > 0 ? (
              <motion.ul
                variants={rise}
                className={cn(
                  "grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2",
                  compact ? "mt-3 text-[12px]" : "mt-4"
                )}
              >
                {product.attributes.map((attribute) => (
                  <li key={attribute.id} className="flex items-start gap-2 leading-5">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--primary-color)]/65"
                    />
                    <span className="min-w-0">
                      <span className="text-[var(--text-light)]">{attribute.label}:</span>{" "}
                      <span className="font-medium text-[var(--text-main)]">{attribute.value}</span>
                    </span>
                  </li>
                ))}
              </motion.ul>
            ) : null}
          </>
        ) : null}

        {/* Nhóm 3: Màu sắc · Kích thước · Số lượng dàn đều thoáng trên 1 hàng */}
        {optionGroupCount > 0 ? (
          <motion.div
            variants={rise}
            className={cn(
              "flex flex-wrap items-start gap-y-6",
              optionGroupCount >= 3 ? "gap-x-10" : "gap-x-12",
              compact && "mt-3.5"
            )}
          >
            {product.colors.length > 0 ? (
              <div className="min-w-0">
                <h2 className="font-(family-name:--font-lora) text-[13px] font-semibold text-(--text-main)">
                  {t('details.color')}: <span className="font-normal text-(--text-light)">{selectedColor}</span>
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {product.colors.map((color) => {
                    const isActive = selectedColor === color.name;
                    return (
                      <button
                        key={color.name}
                        type="button"
                        title={color.name}
                        aria-label={color.name}
                        aria-pressed={isActive}
                        onClick={() => onColorSelect(color.name, color.imageSrc)}
                        className="relative grid size-8 cursor-pointer place-items-center"
                      >
                        {isActive ? (
                          <motion.span
                            layoutId={previewMode ? "preview-product-color-ring" : "product-color-ring"}
                            className="absolute inset-0 border-2 border-(--primary-color)"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          />
                        ) : null}
                        <span
                          className="size-5 shadow-[0_1px_3px_rgba(0,0,0,0.28)] transition-transform duration-300 hover:scale-110"
                          style={{ backgroundColor: color.hex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {selectableSizes.length > 0 ? (
              <div className="min-w-0">
                <h2 className="font-(family-name:--font-lora) text-[13px] font-semibold text-(--text-main)">
                  {t('details.size')}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {selectableSizes.map((size) => {
                    const isActive = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onSizeSelect(size)}
                        className={`relative h-8 min-w-8 cursor-pointer border px-2.5 text-xs font-semibold transition-colors duration-300 ${
                          isActive
                            ? 'border-(--primary-color) text-white'
                            : 'border-(--border) text-(--text-main) hover:border-(--primary-color)'
                        }`}
                      >
                        {isActive ? (
                          <motion.span
                            layoutId={previewMode ? "preview-product-size-fill" : "product-size-fill"}
                            className="absolute inset-0 bg-(--primary-color)"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          />
                        ) : null}
                        <span className="relative">
                          {size === 'CUSTOM'
                            ? t('details.customSize')
                            : size === 'FREE_SIZE'
                              ? t('details.freeSize')
                              : size}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {!previewMode && !isCustomProduct ? (
              <div className="shrink-0">
                <h2 className="font-(family-name:--font-lora) text-[13px] font-semibold text-(--text-main)">
                  {t('quickTailor.quantityLabel')}
                </h2>
                <QuantitySelector
                  size="sm"
                  value={quantity}
                  onChange={onQuantityChange ?? (() => {})}
                  max={MAX_LINE_QUANTITY}
                  labels={{ decrease: t('quantity.decrease'), increase: t('quantity.increase') }}
                  className="mt-2"
                />
              </div>
            ) : null}
          </motion.div>
        ) : null}
      </motion.div>

      {/* Hàng thao tác mua neo sát đáy cột thông tin, thẳng hàng với đáy dải ảnh thu nhỏ */}
      {!previewMode ? (
        <motion.div
          ref={actionRowRef}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.45, ease: EASE }}
          className="pt-1"
        >
          {isCustomProduct ? (
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {onOpenSizeGuide && !inlineSizeGuide ? (
                <ActionButton
                  variant="dialog"
                  size="md"
                  icon={<Ruler size={15} strokeWidth={1.6} />}
                  onClick={onOpenSizeGuide}
                  className="min-h-11 flex-1 px-4 sm:flex-none"
                >
                  {t('details.sizeGuide')}
                </ActionButton>
              ) : null}
              <ActionButton
                variant="confirm"
                size="md"
                icon={<Scissors size={15} strokeWidth={1.6} />}
                onClick={onCustomTailor}
                className="min-h-11 flex-1 sm:w-56 sm:flex-none"
              >
                {t('customTailor')}
              </ActionButton>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {onOpenSizeGuide && !inlineSizeGuide ? (
                <ActionButton
                  variant="dialog"
                  size="md"
                  icon={<Ruler size={15} strokeWidth={1.6} />}
                  onClick={onOpenSizeGuide}
                  className="min-h-11 px-4"
                >
                  {t('details.sizeGuide')}
                </ActionButton>
              ) : null}

              <ActionButton
                variant="dialog"
                size="md"
                icon={<ShoppingBag size={15} strokeWidth={1.6} />}
                disabled={!canPurchase}
                onClick={handleAddToCart}
                className="min-h-11 flex-1 sm:min-w-44 sm:flex-none"
              >
                {t('addToCart')}
              </ActionButton>

              {onBuyNow ? (
                <ActionButton
                  variant="confirm"
                  size="md"
                  disabled={!canPurchase}
                  onClick={onBuyNow}
                  className="min-h-11 flex-1 sm:min-w-36 sm:flex-none"
                >
                  {t('buyNow')}
                </ActionButton>
              ) : null}
            </div>
          )}
        </motion.div>
      ) : null}

      {/* Thanh mua nhanh dính đáy (mobile/tablet) khi hàng nút đã cuộn khỏi màn hình */}
      <AnimatePresence>
        {!previewMode && isPastActionRow ? (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.45, ease: EASE }}
            className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-[var(--border)] bg-[var(--bg-card)]/95 px-4 py-2.5 shadow-[0_-12px_28px_-16px_rgba(42,37,37,0.35)] backdrop-blur-sm lg:hidden"
          >
            <span className="relative aspect-[3/4] w-9 shrink-0 overflow-hidden bg-[var(--bg-secondary)]">
              <Image src={currentImageSrc} alt="" fill unoptimized sizes="36px" className="object-cover" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-[family-name:var(--font-playfair)] text-[13px] font-semibold text-[var(--text-main)]">
                {product.name}
              </p>
              <p className="truncate text-[11px] text-[var(--text-light)]">
                <span className="font-semibold text-[var(--primary-ink)]">{priceText}</span>
                {!isCustomProduct && selectedSize ? ` · ${t('sizeLabel')} ${selectedSize}` : ''}
              </p>
            </div>
            {isCustomProduct ? (
              <ActionButton
                variant="confirm"
                size="md"
                icon={<Scissors size={14} strokeWidth={1.6} />}
                onClick={onCustomTailor}
                className="shrink-0 px-4"
              >
                {t('customTailor')}
              </ActionButton>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <ActionButton
                  variant="dialog"
                  size="md"
                  disabled={!canPurchase}
                  onClick={handleAddToCart}
                  className="px-3"
                >
                  <ShoppingBag size={15} strokeWidth={1.6} />
                </ActionButton>
                {onBuyNow ? (
                  <ActionButton variant="confirm" size="md" disabled={!canPurchase} onClick={onBuyNow} className="px-4">
                    {t('buyNow')}
                  </ActionButton>
                ) : null}
              </div>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

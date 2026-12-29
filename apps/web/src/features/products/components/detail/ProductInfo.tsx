'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { ArrowDown, ArrowUpRight, Scissors, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Rating, RoundedStar } from '@smastrom/react-rating';
import '@smastrom/react-rating/style.css';
import { formatVnd } from '@repo/shared';

import { Link } from '@/i18n/routing';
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
  /** Bảng kích thước nội tuyến (chỉ dùng nếu có truyền riêng) */
  inlineSizeGuide?: React.ReactNode;
  /** Ẩn khối bảng thông số cũ của preview (màn storefront dùng bố cục tích hợp sạch hơn) */
  hideSpecs?: boolean;
  /** Ẩn nút "Thêm vào giỏ hàng" lớn ở hàng đáy (khi đã đưa thành icon đặt cạnh tim trên ảnh) */
  hideAddToCart?: boolean;
  /** Tổng số lượt đánh giá dạng số nguyên để hiển thị gọn cạnh điểm sao */
  reviewCount?: number;
  /** Giá của size đang chọn (VND) */
  selectedPrice: { price: number; originalPrice?: number };
  canPurchase?: boolean;
  selectableSizes?: string[];
  /** Ảnh đại diện cho thanh mua nhanh trên mobile */
  currentImageSrc?: string;
  /** Bấm số lượt đánh giá -> cuộn xuống phần đánh giá bên dưới */
  onShowReviews?: () => void;
  /** Bấm "Bảng kích thước" -> cuộn xuống mục bảng size bên dưới */
  onShowSizeGuide?: () => void;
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
  inlineSizeGuide,
  hideSpecs = false,
  hideAddToCart = false,
  reviewCount,
  selectedPrice,
  canPurchase = true,
  selectableSizes = product.sizes,
  locale,
  currentImageSrc = '',
  onShowReviews,
  onShowSizeGuide,
  previewMode = false,
  compact = false,
}: ProductInfoProps) {
  const t = useTranslations('Product');
  const actionRowRef = useRef<HTMLDivElement>(null);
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
  const numericReviewCount =
    reviewCount !== undefined ? reviewCount : Number(product.reviewCount.match(/\d+/)?.[0] ?? 0);
  const priceText = product.variants || product.sizePrices ? formatVnd(selectedPrice.price, locale) : product.price;
  const originalPriceText =
    product.variants || product.sizePrices
      ? selectedPrice.originalPrice
        ? formatVnd(selectedPrice.originalPrice, locale)
        : null
      : (product.originalPrice ?? null);

  const handleAddToCart = () => {
    onAddToCart?.();
  };

  const formatSizeLabel = (size: string) =>
    size === 'CUSTOM'
      ? t('details.customSize')
      : size === 'FREE_SIZE'
        ? t('details.freeSize')
        : size;

  const saleModeLabel = product.saleMode
    ? t(`saleModes.${product.saleMode}`)
    : t(`purchaseTypes.${product.purchaseType}`);
  const hasSetItems = Boolean(product.setItems && product.setItems.length > 0);
  const descriptionText = (product.longDescription || product.description || '').trim();
  const hasAttributes = Boolean(product.attributes && product.attributes.length > 0);
  const showMaterialInDetails = hideSpecs && Boolean(product.material);

  const optionGroupCount =
    Number(product.colors.length > 0) +
    Number(selectableSizes.length > 0) +
    Number(!previewMode && !isCustomProduct);

  /**
   * Cụm chọn Màu sắc · Kích thước · Số lượng:
   * - Đồng bộ chiều cao `h-10` (40px) khớp tuyệt đối với nút MUA NGAY để đứng cùng 1 hàng gọn gàng.
   * - Kích thước dùng cùng kiểu ô vuông + khung viền đỏ đô trượt theo mục đang chọn giống Màu sắc.
   */
  const variantControls =
    optionGroupCount > 0 ? (
      <div
        className={cn(
          'flex flex-wrap items-end gap-y-4',
          previewMode ? (optionGroupCount >= 3 ? 'gap-x-8' : 'gap-x-10') : 'gap-x-6 xl:gap-x-7'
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
                    className="relative grid size-10 cursor-pointer place-items-center"
                  >
                    {isActive ? (
                      <motion.span
                        layoutId={previewMode ? 'preview-product-color-ring' : 'product-color-ring'}
                        className="absolute inset-0 border-2 border-(--primary-color)"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    ) : null}
                    <span
                      className="size-6 shadow-[0_1px_3px_rgba(0,0,0,0.28)] transition-transform duration-300 hover:scale-110"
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
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-(family-name:--font-lora) text-[13px] font-semibold text-(--text-main)">
                {t('details.size')}:{' '}
                <span className="font-normal text-(--text-light)">{selectedSize ? formatSizeLabel(selectedSize) : ''}</span>
              </h2>
              {onShowSizeGuide && !previewMode ? (
                <button
                  type="button"
                  onClick={onShowSizeGuide}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium text-(--primary-ink) underline decoration-(--primary-color)/35 underline-offset-3 transition-colors hover:decoration-(--primary-color)"
                >
                  <span>{t('details.sizeGuide')}</span>
                  <ArrowDown size={11} strokeWidth={1.8} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {selectableSizes.map((size) => {
                const isActive = selectedSize === size;
                const label = formatSizeLabel(size);
                const isSquare = label.length <= 3;
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSizeSelect(size)}
                    className={cn(
                      'relative grid shrink-0 cursor-pointer place-items-center',
                      isSquare ? 'size-10' : 'h-10 px-2'
                    )}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId={previewMode ? 'preview-product-size-ring' : 'product-size-ring'}
                        className="absolute inset-0 border-2 border-(--primary-color)"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    ) : null}
                    <span
                      className={cn(
                        'relative grid place-items-center bg-(--bg-card) text-xs font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.28)] transition-transform duration-300 hover:scale-110',
                        isSquare ? 'size-6' : 'h-6 px-2',
                        isActive ? 'text-(--primary-ink)' : 'text-(--text-main)'
                      )}
                    >
                      {label}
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
              className="mt-2 h-10 w-[104px] px-1.5"
            />
          </div>
        ) : null}
      </div>
    ) : null;

  return (
    <div className="flex h-full min-w-0 flex-col justify-between gap-6">
      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className={cn('flex flex-col', compact ? 'gap-3.5' : 'gap-5')}
      >
        {/* Nhóm 1: Ngữ cảnh (danh mục · mã SP · hình thức bán), tiêu đề, giá + sao, mô tả & đặc tính */}
        <div>
          {hideSpecs ? (
            <motion.div
              variants={rise}
              className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
            >
              <div className="flex flex-wrap items-center gap-2 uppercase tracking-[1.6px] text-(--text-light)">
                {product.category ? <span>{product.category}</span> : null}
                {product.category && (product.sku || product.id) ? (
                  <span aria-hidden="true" className="size-1 rotate-45 bg-(--accent-color)" />
                ) : null}
                {product.sku || product.id ? (
                  <span className="font-mono tracking-[1px] text-(--text-light)/85">{product.sku || product.id}</span>
                ) : null}
              </div>

              <span className="inline-flex items-center rounded-[2px] border border-(--primary-color)/30 bg-(--primary-color)/[0.06] px-2 py-0.5 text-[11px] font-medium text-(--primary-ink)">
                {saleModeLabel}
              </span>
            </motion.div>
          ) : null}

          <motion.div variants={rise} className="flex items-start justify-between gap-4">
            <h1
              className={cn(
                'font-semibold leading-tight text-[var(--primary-ink)]',
                compact ? 'text-[1.25rem] sm:text-[1.375rem]' : 'text-[1.625rem] sm:text-[1.875rem] xl:text-[2.125rem]'
              )}
            >
              {product.name}
            </h1>
            {!canPurchase ? (
              <span
                className={cn(
                  'mt-0.5 shrink-0 px-2.5 py-1 text-[11px] font-semibold',
                  compact
                    ? 'rounded-md border border-[#E8DFD8] bg-[#F3ECE7] font-medium text-[var(--destructive)]'
                    : 'bg-[var(--destructive)]/10 text-[var(--destructive)]'
                )}
              >
                {t('details.outOfStock')}
              </span>
            ) : null}
          </motion.div>

          {!hideSpecs && product.description && product.longDescription && product.description !== product.longDescription ? (
            <motion.p variants={rise} className={cn('text-[var(--text-light)]', compact ? 'mt-1 text-[13px]' : 'mt-1.5 text-sm')}>
              {product.description}
            </motion.p>
          ) : null}

          {/* Giá nối liền với đánh giá sao */}
          <motion.div
            variants={rise}
            className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5', compact ? 'mt-2' : 'mt-2.5')}
          >
            <div className="flex h-9 items-baseline gap-2.5 overflow-hidden" aria-live="polite">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={priceText}
                  initial={{ y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: '-100%', opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className={cn('font-semibold text-[var(--primary-ink)]', compact ? 'text-[1.25rem]/8' : 'text-[1.5rem]/9')}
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
            </div>

            <span aria-hidden="true" className="h-3.5 w-px bg-(--border)" />

            <div className="flex items-center gap-1.5 text-[13px] text-[var(--text-light)]">
              <Rating style={{ maxWidth: 74 }} value={parseFloat(product.rating) || 0} itemStyles={ratingStyles} readOnly />
              <span className="font-semibold tabular-nums text-[var(--text-main)]">{product.rating}</span>
              {onShowReviews && !previewMode ? (
                <button
                  type="button"
                  onClick={onShowReviews}
                  className="cursor-pointer tabular-nums underline-offset-4 transition-colors hover:text-[var(--primary-ink)] hover:underline"
                >
                  ({numericReviewCount})
                </button>
              ) : (
                <span className="tabular-nums">({numericReviewCount})</span>
              )}
            </div>
          </motion.div>

          {/* Mô tả sản phẩm */}
          {descriptionText ? (
            <motion.p
              variants={rise}
              className={cn(
                'max-w-3xl whitespace-pre-line text-[var(--text-main)]/90',
                compact ? 'mt-2 text-[13px] leading-relaxed text-[#5C4D52]' : 'mt-4 text-sm leading-7'
              )}
            >
              {descriptionText}
            </motion.p>
          ) : null}

          {/* Chất liệu (có link sang Thư mục vải) nối liền với đặc tính thiết kế (Kiểu cổ, Kiểu tay, Họa tiết...) */}
          {showMaterialInDetails || hasAttributes ? (
            <motion.ul
              variants={rise}
              className={cn(
                'grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2',
                compact ? 'mt-3 text-[12px]' : 'mt-5 border-t border-(--border)/70 pt-4'
              )}
            >
              {showMaterialInDetails ? (
                <li className="flex items-start gap-2 leading-5">
                  <span
                    aria-hidden="true"
                    className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--primary-color)]/65"
                  />
                  <span className="min-w-0">
                    <span className="text-[var(--text-light)]">{t('materialLabel')}:</span>{' '}
                    {product.materialCode ? (
                      <Link
                        href={`/fabrics?fabric=${encodeURIComponent(product.materialCode)}`}
                        className="inline-flex items-center gap-0.5 font-medium text-(--primary-ink) underline decoration-(--primary-color)/35 underline-offset-3 transition-colors hover:decoration-(--primary-color)"
                      >
                        <span>{product.material}</span>
                        <ArrowUpRight size={12} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
                      </Link>
                    ) : (
                      <span className="font-medium text-[var(--text-main)]">{product.material}</span>
                    )}
                  </span>
                </li>
              ) : null}
              {product.attributes?.map((attribute) => (
                <li key={attribute.id} className="flex items-start gap-2 leading-5">
                  <span
                    aria-hidden="true"
                    className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--primary-color)]/65"
                  />
                  <span className="min-w-0">
                    <span className="text-[var(--text-light)]">{attribute.label}:</span>{' '}
                    <span className="font-medium text-[var(--text-main)]">{attribute.value}</span>
                  </span>
                </li>
              ))}
            </motion.ul>
          ) : null}

          {/* Các món trong bộ — hiển thị gọn 1 dải với sản phẩm bán Theo bộ */}
          {hideSpecs && hasSetItems ? (
            <motion.div
              variants={rise}
              className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 border border-(--border)/75 bg-(--bg-secondary)/45 px-3.5 py-2.5 text-xs"
            >
              <span className="font-semibold uppercase tracking-[1px] text-(--text-light)">
                {t('details.setItems')}:
              </span>
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-(--text-main)">
                {product.setItems!.map((item, index) => (
                  <li key={`${item.label}-${index}`} className="inline-flex items-baseline gap-1">
                    {index > 0 ? (
                      <span aria-hidden="true" className="mr-2 size-1 rotate-45 bg-(--accent-color)" />
                    ) : null}
                    <span>{item.label}</span>
                    <span className="font-mono text-[11px] font-semibold text-(--primary-ink)">×{item.quantity}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ) : null}
        </div>

        {/* Chế độ preview giữ cụm chọn màu & size ngay trong thân */}
        {previewMode && variantControls ? (
          <motion.div variants={rise} className={cn(compact && 'mt-1')}>
            {variantControls}
          </motion.div>
        ) : null}

        {inlineSizeGuide ? (
          <motion.div variants={rise}>
            <div className="scrollbar-brand max-h-[250px] overflow-y-auto">{inlineSizeGuide}</div>
          </motion.div>
        ) : null}

        {/* Thông số cơ bản (chỉ giữ cho chế độ preview) */}
        {!hideSpecs ? (
          <motion.dl
            variants={rise}
            className={cn(
              'grid grid-cols-2 gap-x-6 gap-y-1.5 text-[var(--text-light)]',
              compact
                ? 'mt-1 rounded-xl border border-[#E8DFD8] bg-[#F7F2EE]/70 p-3 text-[12px]'
                : 'mt-2 text-[13px]'
            )}
          >
            <div>
              <dt className="inline font-medium text-[var(--text-main)]">{t('details.sku')}:</dt>{' '}
              <dd className="inline font-mono">{product.sku || product.id}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[var(--text-main)]">{t('details.category')}:</dt>{' '}
              <dd className="inline">{product.category}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[var(--text-main)]">{t('materialLabel')}:</dt>{' '}
              <dd className="inline">{product.material}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[var(--text-main)]">{t('purchaseTypeLabel')}:</dt>{' '}
              <dd className="inline">{t(`purchaseTypes.${product.purchaseType}`)}</dd>
            </div>
          </motion.dl>
        ) : null}
      </motion.div>

      {/* Hàng đáy 1 hàng thẳng tắp (`h-10` đồng bộ): Màu sắc · Kích thước · Số lượng + MUA NGAY / ĐẶT MAY ĐO */}
      {!previewMode ? (
        <motion.div
          ref={actionRowRef}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35, ease: EASE }}
          className="flex flex-wrap items-end justify-between gap-x-5 gap-y-4 border-t border-(--border)/70 pt-5 lg:flex-nowrap"
        >
          {variantControls ? <div className="min-w-0">{variantControls}</div> : <div />}

          {isCustomProduct ? (
            <div className="flex shrink-0 items-center gap-2.5">
              <ActionButton
                variant="confirm"
                size="md"
                icon={<Scissors size={15} strokeWidth={1.6} />}
                onClick={onCustomTailor}
                className="h-10 min-h-10 w-full px-6 sm:w-auto sm:min-w-48"
              >
                {t('customTailor')}
              </ActionButton>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-2.5">
              {!hideAddToCart ? (
                <ActionButton
                  variant="dialog"
                  size="md"
                  icon={<ShoppingBag size={15} strokeWidth={1.6} />}
                  disabled={!canPurchase}
                  onClick={handleAddToCart}
                  className="h-10 min-h-10 px-5"
                >
                  {t('addToCart')}
                </ActionButton>
              ) : null}

              {onBuyNow ? (
                <ActionButton
                  variant="confirm"
                  size="md"
                  disabled={!canPurchase}
                  onClick={onBuyNow}
                  className={cn(
                    'h-10 min-h-10 px-6',
                    hideAddToCart ? 'min-w-44 xl:min-w-48' : 'min-w-36'
                  )}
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
                {!isCustomProduct && selectedSize ? ` · ${t('sizeLabel')} ${formatSizeLabel(selectedSize)}` : ''}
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

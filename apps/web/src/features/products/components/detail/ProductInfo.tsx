'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import { Check, Ruler, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Rating, RoundedStar } from '@smastrom/react-rating';
import '@smastrom/react-rating/style.css';
import { formatVnd } from '@repo/shared';

import { QuantitySelector } from '@/components/shared/QuantitySelector';
import { HeartToggle } from '../HeartToggle';
import { ActionButton } from '@/components/shared/ActionButton';
import { cn } from '@/lib/utils';
import { MAX_LINE_QUANTITY } from '@/features/cart';
import { type DisplayProduct } from '../../types/products.types';

interface ProductInfoProps {
  product: DisplayProduct;
  locale: 'vi' | 'en';
  customMeasurementFields?: Array<{ field_key: string; label: string; placeholder: string; required: boolean }>;
  selectedColor: string;
  onColorSelect: (colorName: string, imageSrc?: string) => void;
  selectedSize: string;
  onSizeSelect: (size: string) => void;
  customMeasurements?: Record<string, string>;
  onCustomMeasurementChange?: (fieldKey: string, value: string) => void;
  quantity?: number;
  onQuantityChange?: (qty: number) => void;
  isWishlisted?: boolean;
  onWishlistToggle?: () => void;
  /** Trả về `true` khi đã thêm vào giỏ (thiếu số đo -> `false`) */
  onAddToCart?: () => boolean;
  /** Giá của size đang chọn (VND) */
  selectedPrice: { price: number; originalPrice?: number };
  canPurchase?: boolean;
  selectableSizes?: string[];
  /** Ảnh đại diện cho thanh mua nhanh trên mobile */
  currentImageSrc?: string;
  /** Bấm số lượt đánh giá -> chuyển sang tab "Đánh giá" */
  onShowReviews?: () => void;
  /** Chế độ xem trước: ẩn hàng thêm giỏ & form số đo, tối ưu hiển thị trong dialog */
  previewMode?: boolean;
  /** Thu nhỏ nhẹ typography và khoảng cách khi nằm trong dialog */
  compact?: boolean;
}

const EASE = [0.22, 1, 0.36, 1] as const;
/** Thời gian giữ trạng thái "Đã thêm" trên nút */
const ADDED_FEEDBACK_MS = 1800;

const ratingStyles = {
  itemShapes: RoundedStar,
  activeFillColor: '#ff9e00',
  inactiveFillColor: '#ffeed6',
};

/** Các khối thông tin hiện lần lượt từ trên xuống khi vào trang */
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.15 } },
};
const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

export default function ProductInfo({
  product,
  customMeasurementFields = [],
  selectedColor,
  onColorSelect,
  selectedSize,
  onSizeSelect,
  customMeasurements = {},
  onCustomMeasurementChange,
  quantity = 1,
  onQuantityChange,
  isWishlisted = false,
  onWishlistToggle,
  onAddToCart,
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
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionRowRef = useRef<HTMLDivElement>(null);
  // Hàng nút mua đã cuộn QUA phía trên màn hình -> hiện thanh mua nhanh dính đáy (mobile).
  // Không hiện khi trang vừa mở mà hàng nút còn nằm phía dưới.
  const [isPastActionRow, setIsPastActionRow] = useState(false);

  useEffect(() => () => {
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
  }, []);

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

  const isCustomSizeSelected = /may đo|custom/i.test(selectedSize);
  const priceText = product.variants || product.sizePrices ? formatVnd(selectedPrice.price, locale) : product.price;
  const originalPriceText = product.variants || product.sizePrices
    ? selectedPrice.originalPrice
      ? formatVnd(selectedPrice.originalPrice, locale)
      : null
    : product.originalPrice ?? null;

  const handleAddToCart = () => {
    if (!onAddToCart || !onAddToCart()) return;
    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), ADDED_FEEDBACK_MS);
  };

  const addButtonContent = (
    <AnimatePresence mode="wait" initial={false}>
      {justAdded ? (
        <motion.span
          key="added"
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="flex items-center gap-1.5"
        >
          <Check size={15} strokeWidth={2} />
          {t('addedShort')}
        </motion.span>
      ) : (
        <motion.span
          key="add"
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          className="flex items-center gap-1.5"
        >
          <ShoppingBag size={15} strokeWidth={1.6} />
          {t('addToCart')}
        </motion.span>
      )}
    </AnimatePresence>
  );

  /** Vừa thêm vào giỏ: nút chuyển xanh xác nhận trong chốc lát (ghi đè nền / viền của ActionButton) */
  const addedClass = justAdded ? 'border-emerald-800 bg-emerald-800' : undefined;

  return (
    <div className="min-w-0 lg:pt-1">
      <motion.div variants={stagger} initial="hidden" animate="show">
        <motion.div variants={rise} className="flex items-start justify-between gap-4">
          <h1
            className={cn(
              "font-semibold leading-tight text-[var(--primary-ink)]",
              compact ? "text-[1.25rem] sm:text-[1.375rem]" : "text-[1.5rem] sm:text-[1.75rem] xl:text-[2rem]"
            )}
          >
            {product.name}
          </h1>
          <span
            className={cn(
              "mt-0.5 shrink-0 px-2.5 py-1 text-[11px] font-semibold",
              compact
                ? "rounded-md border border-[#E8DFD8] bg-[#F3ECE7] text-[var(--primary-color)] font-medium"
                : "bg-[var(--bg-secondary)] text-[var(--primary-ink)]"
            )}
          >
            {product.stock}
          </span>
        </motion.div>

        {/* Chỉ hiện mô tả ngắn nếu khác với mô tả chi tiết, tránh lặp lại 2 lần cùng một đoạn văn */}
        {product.description && product.longDescription && product.description !== product.longDescription ? (
          <motion.p variants={rise} className={cn("text-[var(--text-light)]", compact ? "mt-1 text-[13px]" : "mt-1.5 text-sm")}>
            {product.description}
          </motion.p>
        ) : null}

        <motion.div variants={rise} className={cn("flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-light)]", compact ? "mt-2" : "mt-3")}>
          <Rating style={{ maxWidth: 76 }} value={parseFloat(product.rating) || 5} itemStyles={ratingStyles} readOnly />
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
        <motion.div variants={rise} className={cn("flex h-8 items-baseline gap-3 overflow-hidden", compact ? "mt-2.5" : "mt-3")} aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={priceText}
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '-100%', opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className={cn("font-semibold text-[var(--primary-ink)]", compact ? "text-[1.25rem]/8" : "text-[1.375rem]/8")}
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
          <motion.p variants={rise} className={cn("max-w-xl text-[var(--text-main)]/90", compact ? "mt-2.5 text-[13px] leading-relaxed text-[#5C4D52]" : "mt-3 text-sm leading-6")}>
            {product.longDescription || product.description}
          </motion.p>
        ) : null}

        {/* Màu sắc: khung viền trượt theo màu đang chọn */}
        {product.colors.length > 0 ? (
          <motion.div variants={rise} className={compact ? "mt-3.5" : "mt-5"}>
            <h2 className="text-[13px] font-semibold text-[var(--text-main)]">
              {t('details.color')}: <span className="font-normal text-[var(--text-light)]">{selectedColor}</span>
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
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
                        className="absolute inset-0 border-2 border-[var(--primary-color)]"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    ) : null}
                    <span
                      className="size-5 border border-black/10 transition-transform duration-300 hover:scale-110"
                      style={{ backgroundColor: color.hex }}
                    />
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : null}

        {/* Kích thước: nền đỏ đô trượt sang size đang chọn */}
        {selectableSizes.length > 0 ? (
          <motion.div variants={rise} className={compact ? "mt-3.5" : "mt-5"}>
            <h2 className="text-[13px] font-semibold text-[var(--text-main)]">{t('details.size')}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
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
                        ? 'border-[var(--primary-color)] text-white'
                        : 'border-[var(--border)] text-[var(--text-main)] hover:border-[var(--primary-color)]'
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId={previewMode ? "preview-product-size-fill" : "product-size-fill"}
                        className="absolute inset-0 bg-[var(--primary-color)]"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    ) : null}
                    <span className="relative">{size === 'CUSTOM' ? t('details.customSize') : size === 'FREE_SIZE' ? t('details.freeSize') : size}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : null}
      </motion.div>

      {/* Form số đo: chỉ hiện ở trang mua hàng (không hiện ở chế độ xem trước) */}
      <AnimatePresence initial={false}>
        {!previewMode && isCustomSizeSelected && customMeasurementFields.length > 0 ? (
          <motion.div
            key="measurements"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="mt-6 border border-[var(--border)] border-l-2 border-l-[var(--primary-color)] bg-[var(--bg-secondary)] p-4">
              <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--primary-ink)]">
                <Ruler size={14} strokeWidth={1.6} />
                {t('details.enterMeasurements')}
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {customMeasurementFields.map((field, index) => (
                  <motion.label
                    key={field.field_key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.15 + index * 0.05, ease: EASE }}
                    className="flex flex-col"
                  >
                    <span className="mb-1 text-[10px] font-semibold text-[var(--text-main)]">
                      {field.label}
                      {field.required ? <span className="text-[var(--primary-ink)]"> *</span> : null}
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={1}
                      placeholder={field.placeholder}
                      required={field.required}
                      value={customMeasurements[field.field_key] || ''}
                      onChange={(e) => onCustomMeasurementChange?.(field.field_key, e.target.value)}
                      className="h-9 border border-[var(--border)] bg-[var(--bg-main)] px-2 text-[12px] outline-none transition-colors focus:border-[var(--primary-color)]"
                    />
                  </motion.label>
                ))}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Hàng mua: số lượng + thêm vào giỏ + yêu thích (chỉ hiện ở trang mua hàng) */}
      {!previewMode ? (
        <motion.div
          ref={actionRowRef}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.75, ease: EASE }}
          className="mt-6 flex w-full flex-row items-center gap-2 sm:gap-3"
        >
          <QuantitySelector
            value={quantity}
            onChange={onQuantityChange ?? (() => {})}
            max={MAX_LINE_QUANTITY}
            labels={{ decrease: t('quantity.decrease'), increase: t('quantity.increase') }}
          />

          <ActionButton variant="confirm" size="md" disabled={!canPurchase} onClick={handleAddToCart} className={cn('min-h-11 flex-1 sm:w-60 sm:flex-none', addedClass)}>
            {addButtonContent}
          </ActionButton>

          {/* Yêu thích: chỉ icon (không viền), tim nảy + toả hạt khi bấm — HeartToggle dùng chung */}
          <HeartToggle
            active={isWishlisted}
            onToggle={onWishlistToggle ?? (() => {})}
            labelOn={t('removeFromWishlist')}
            labelOff={t('addToWishlist')}
            tone="onSurface"
            iconSize={22}
            className="size-11 shrink-0"
          />
        </motion.div>
      ) : null}

      {/* Thông số */}
      <motion.dl
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.9 }}
        className={cn(
          "grid gap-x-6 gap-y-1.5 border-t border-[var(--border)] text-[var(--text-light)] sm:grid-cols-2",
          compact
            ? "mt-4 rounded-xl border border-[#E8DFD8] bg-[#F7F2EE]/70 p-3 text-[12px]"
            : "mt-6 pt-4 text-[13px]"
        )}
      >
        <div>
          <dt className="inline font-medium text-[var(--text-main)]">{t('details.sku')}:</dt>{" "}
          <dd className="inline font-mono text-[#52525B]">{product.sku || product.id}</dd>
        </div>
        <div>
          <dt className="inline font-medium text-[var(--text-main)]">{t('details.category')}:</dt>{" "}
          <dd className="inline text-[#52525B]">{product.category}</dd>
        </div>
        <div>
          <dt className="inline font-medium text-[var(--text-main)]">{t('materialLabel')}:</dt>{" "}
          <dd className="inline text-[#52525B]">{product.material}</dd>
        </div>
        <div>
          <dt className="inline font-medium text-[var(--text-main)]">{t('purchaseTypeLabel')}:</dt>{" "}
          <dd className="inline text-[#52525B]">{t(`purchaseTypes.${product.purchaseType}`)}</dd>
        </div>
      </motion.dl>

      {/* Thanh mua nhanh dính đáy (mobile/tablet) khi hàng nút đã cuộn khỏi màn hình (chỉ trang mua hàng) */}
      <AnimatePresence>
        {!previewMode && isPastActionRow ? (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.45, ease: EASE }}
            className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-[var(--border)] bg-[var(--bg-card)]/95 px-4 py-2.5 shadow-[0_-12px_28px_-16px_rgba(42,37,37,0.35)] backdrop-blur-sm lg:hidden"
          >
            <span className="relative aspect-[3/4] w-9 shrink-0 overflow-hidden bg-[var(--bg-secondary)]">
              <Image src={currentImageSrc} alt="" fill sizes="36px" className="object-cover" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-[family-name:var(--font-playfair)] text-[13px] font-semibold text-[var(--text-main)]">{product.name}</p>
              <p className="truncate text-[11px] text-[var(--text-light)]">
                <span className="font-semibold text-[var(--primary-ink)]">{priceText}</span>
                {selectedSize ? ` · ${t('sizeLabel')} ${selectedSize}` : ''}
              </p>
            </div>
            <ActionButton variant="confirm" size="md" disabled={!canPurchase} onClick={handleAddToCart} className={cn('shrink-0 px-4', addedClass)}>
              {addButtonContent}
            </ActionButton>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

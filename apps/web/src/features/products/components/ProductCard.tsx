'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Scissors, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/routing';
import { parseVndString, useCartStore } from '@/features/cart';
import { useIsWishlisted, useWishlistUndo } from '@/features/wishlist';
import { showToast } from '@/components/ui/toast';
import { flyToCart } from '../utils/flyToCart';
import { AppTooltip } from '@/components/shared/AppTooltip';
import { HeartToggle } from './HeartToggle';
import { SaleGlow } from './SaleGlow';
import { materialKeys } from '../constants/filters';
import type { ProductColorSwatch } from '../types/products.types';

/** Dùng chung cho Link ở tiêu đề và router.push khi bấm thẻ (kiểu của router hẹp hơn Link) */
type ProductHref = Parameters<ReturnType<typeof useRouter>['push']>[0];

type ProductCardProps = {
  imageSrc?: string;
  hoverImageSrc?: string;
  imageAlt?: string;
  name?: string;
  description?: string;
  /** Giá đã định dạng để hiển thị */
  price?: string;
  /** Giá số nguyên VND dùng cho giỏ hàng (bắt buộc khi có dữ liệu thật từ API) */
  priceValue?: number;
  /** Slug sản phẩm — khóa nhận diện trong giỏ hàng */
  slug?: string;
  originalPrice?: string;
  /** Giá gốc số nguyên VND (dùng cho danh sách yêu thích) */
  originalPriceValue?: number;
  colorSwatches?: ProductColorSwatch[];
  sizes?: string[];
  material?: string;
  purchaseType?: string;
  objectFit?: 'cover' | 'contain';
  productHref?: ProductHref;
  /** Hiện nút yêu thích (tim) — tắt ở trang Yêu thích vì mọi thẻ ở đó đều đã thích */
  showWishlist?: boolean;
  chooseVariant?: boolean;
  /** Ưu tiên tải ảnh chính (LCP) cho hàng sản phẩm đầu tiên */
  priority?: boolean;
  /** Xử lý riêng khi bấm "Đặt may đo" (VD mở panel đặt may nhanh ngay tại danh sách) */
  onCustomTailor?: () => void;
};

const MAX_SWATCHES = 4;

/**
 * Thẻ sản phẩm dùng chung (trang chủ, danh sách, sản phẩm liên quan…) kiểu tạp chí:
 * ảnh dọc chiếm trọn thẻ, chữ tối giản bên dưới (tên — chất liệu — giá + màu).
 * - Có giá gốc → khung ảnh viền vàng óng lấp lánh (SaleGlow: luồng sáng chạy quanh viền + sao nhấp nháy),
 *   số % giảm vàng đậm cạnh giá gốc (lining-nums: số cao đều, thẳng hàng với dấu %).
 * - Nút yêu thích: HeartToggle (chỉ icon, tim nảy + toả hạt khi thích).
 * - Rê chuột (desktop): ảnh phụ mờ dần vào + phóng rất chậm, nút yêu thích trượt vào, dải "Thêm vào giỏ" trượt lên.
 *   Mọi chuyển động vào / ra dùng chung một đường cong êm và thời lượng dài để mượt, không giật khi rê ra nhanh.
 * - Mobile / tablet (< lg): kiểu thẻ trắng gọn — tên 2 dòng, giá (giá gốc + % giảm bên dưới) + nút giỏ tròn đỏ đô ở đáy thẻ
 *   (không có rê chuột nên nút phải luôn thấy và đủ lớn để chạm), tim luôn hiện ở góc ảnh.
 */
export function ProductCard({
  imageSrc = '/logo.png',
  hoverImageSrc,
  imageAlt = 'Product image',
  name = '',
  description,
  price = '',
  priceValue,
  slug,
  originalPrice,
  originalPriceValue,
  colorSwatches = [],
  sizes = [],
  material,
  purchaseType,
  objectFit,
  productHref,
  showWishlist = true,
  chooseVariant = false,
  priority = false,
  onCustomTailor,
}: ProductCardProps) {
  const t = useTranslations('Product');
  const { toggleWithUndo } = useWishlistUndo();
  const fallbackImageSrc = '/logo.png';
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const [hoverImageFailed, setHoverImageFailed] = useState(false);
  // Chỉ mount ảnh hover sau lần đầu rê chuột (desktop) để giảm một nửa lượng tải ảnh lúc mở trang
  const [hasHovered, setHasHovered] = useState(false);
  const currentImageSrc = failedImageSrc === imageSrc ? fallbackImageSrc : imageSrc;
  const isPlaceholder = currentImageSrc === fallbackImageSrc;
  const fitMode = objectFit ?? (isPlaceholder ? 'contain' : 'cover');
  const showHoverImage = Boolean(hoverImageSrc) && !hoverImageFailed && !isPlaceholder && hasHovered;
  const imageClassName = `transition-[opacity,scale] duration-[1400ms,2200ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform group-hover:scale-[1.05] ${
    fitMode === 'cover' ? 'object-cover' : 'object-contain px-8 py-10 sm:px-10'
  }`;
  const imageSizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 300px';

  const router = useRouter();
  const imageFrameRef = useRef<HTMLDivElement>(null);
  const targetHref = productHref ?? '/products';

  /**
   * Bấm vào bất kỳ đâu trên thẻ -> sang trang chi tiết.
   * Bỏ qua khi bấm vào link (tiêu đề đã tự điều hướng), nút (yêu thích / giỏ hàng)
   * hoặc phần tử tự xử lý tương tác (VD thẻ giảm giá treo kéo được — `data-card-ignore-click`).
   */
  const handleCardClick = (e: React.MouseEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('a, button, [data-card-ignore-click]')) return;
    router.push(targetHref);
  };

  // Dòng phụ dưới tên: ưu tiên chất liệu (ngắn, dễ so sánh), không có thì dùng mô tả
  const subline = material ? (materialKeys[material] ? t(`materials.${materialKeys[material]}`) : material) : description;
  const itemSlug = slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  // Giỏ hàng / yêu thích lưu số nguyên VND; dữ liệu mock hiện chỉ có chuỗi giá đã định dạng
  const itemPrice = priceValue ?? parseVndString(price);
  const isWishlisted = useIsWishlisted(itemSlug);

  const isCustom = purchaseType === 'custom';

  /* % giảm giá: ưu tiên số nguyên VND, thiếu thì đọc từ chuỗi giá đã định dạng */
  const originalValue = originalPriceValue ?? (originalPrice ? parseVndString(originalPrice) : 0);
  const discountPercent =
    originalValue > itemPrice && itemPrice > 0 ? Math.round((1 - itemPrice / originalValue) * 100) : 0;

  /**
   * Thêm nhanh: hàng may sẵn -> size M (hoặc size đầu tiên nếu không có M);
   * hàng may đo -> sang trang chi tiết để nhập số đo (không thêm thẳng vào giỏ).
   */
  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isCustom) {
      if (onCustomTailor) {
        onCustomTailor();
        return;
      }
      router.push(targetHref);
      return;
    }

    if (chooseVariant) {
      router.push(targetHref);
      return;
    }

    const size = sizes.includes('M') ? 'M' : (sizes[0] ?? 'M');
    const color = colorSwatches[0]?.name;
    useCartStore.getState().addItem({
      name,
      slug: itemSlug,
      image: currentImageSrc,
      price: itemPrice,
      originalPrice: originalPriceValue,
      size,
      color,
    });
    flyToCart(currentImageSrc, imageFrameRef.current);
    showToast.action(t('cartAdded'), `${name} · ${t('sizeLabel')} ${size}`);
  };

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    toggleWithUndo({
      slug: itemSlug,
      name,
      image: imageSrc,
      price: itemPrice,
      originalPrice: originalPriceValue,
      subline: subline || undefined,
      purchaseType: purchaseType === 'custom' ? 'custom' : 'ready',
    });
  };

  const extraSwatches = colorSwatches.length - MAX_SWATCHES;

  return (
    <article
      className="group w-full cursor-pointer font-[family-name:var(--font-lora)] text-[var(--text-main)] max-lg:flex max-lg:h-full max-lg:flex-col max-lg:bg-[var(--bg-card)] max-lg:shadow-[0_10px_28px_-18px_rgba(42,37,37,0.35)]"
      onMouseEnter={() => {
        if (!hasHovered) setHasHovered(true);
        router.prefetch(targetHref);
      }}
      onClick={handleCardClick}
    >
      <div ref={imageFrameRef} className="relative aspect-[3/4] overflow-hidden bg-[var(--bg-secondary)]">
        <Image
          src={currentImageSrc}
          alt={imageAlt}
          fill
          priority={priority}
          sizes={imageSizes}
          className={imageClassName}
          onError={() => setFailedImageSrc(imageSrc)}
        />
        {showHoverImage ? (
          <Image
            src={hoverImageSrc as string}
            alt=""
            aria-hidden="true"
            fill
            sizes={imageSizes}
            className={`hidden opacity-0 group-hover:opacity-100 lg:block ${imageClassName}`}
            onError={() => setHoverImageFailed(true)}
          />
        ) : null}

        {originalPrice ? <SaleGlow /> : null}

        {/* Nút yêu thích. Desktop: trượt nhẹ từ phải vào khi rê chuột (đang thích thì luôn hiện); mobile luôn hiện */}
        {showWishlist ? (
          <div
            className={`absolute right-2 top-2 z-10 transition-[opacity,translate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] lg:right-2.5 lg:top-2.5 lg:group-hover:translate-x-0 lg:group-hover:opacity-100 ${
              isWishlisted ? '' : 'lg:translate-x-2 lg:opacity-0'
            }`}
          >
            <HeartToggle
              active={isWishlisted}
              onToggle={handleToggleWishlist}
              labelOn={t('removeFromWishlist')}
              labelOff={t('addToWishlist')}
            />
          </div>
        ) : null}

        {/* Desktop: dải thêm vào giỏ trượt lên khi rê chuột */}
        <button
          type="button"
          onClick={handleAddToCart}
          className="peer absolute inset-x-0 bottom-0 hidden min-h-11 translate-y-full cursor-pointer items-center justify-center gap-2.5 bg-[var(--bg-card)]/95 text-[11px] font-semibold uppercase tracking-[2px] text-[var(--text-main)] backdrop-blur-sm transition-[translate,background-color,color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--primary-color)] hover:text-white focus-visible:translate-y-0 group-hover:translate-y-0 lg:flex"
        >
          {isCustom ? <Scissors size={14} strokeWidth={1.6} /> : <ShoppingBag size={14} strokeWidth={1.6} />}
          {isCustom ? t('customTailor') : t('addToCart')}
        </button>

        {/* Chấm màu góc dưới phải trong ảnh — đổ bóng dịu không viền để nổi trên cả ảnh sáng/tối, trượt lên cùng nút khi rê chuột */}
        {colorSwatches.length > 0 ? (
          <ul
            aria-label={t('colorsLabel')}
            className="pointer-events-none absolute bottom-2 right-2 z-10 flex items-center gap-1.5 transition-[translate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] lg:bottom-2.5 lg:right-2.5 lg:group-hover:-translate-y-11 lg:peer-focus-visible:-translate-y-11"
          >
            {colorSwatches.slice(0, MAX_SWATCHES).map((swatch) => (
              <li
                key={swatch.name}
                title={swatch.name}
                className="pointer-events-auto size-2.5 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.42),0_0_5px_rgba(255,255,255,0.28)] sm:size-3"
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
            {extraSwatches > 0 ? (
              <li className="text-[10px] font-medium leading-none text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.75)]">
                +{extraSwatches}
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>

      <div className="pt-4 max-lg:flex max-lg:flex-1 max-lg:flex-col max-lg:px-2.5 max-lg:pb-3 max-lg:pt-3 sm:max-lg:px-3.5 sm:max-lg:pb-4">
        {/* Desktop: tên cắt 1 dòng → rê chuột / focus hiện tên đầy đủ. Mobile: tên 2 dòng (không có rê chuột để xem tooltip) */}
        <h3 className="min-w-0">
          <AppTooltip content={name} onlyWhenTruncated align="start">
            <Link
              href={targetHref}
              className="block truncate font-[family-name:var(--font-playfair)] text-[15px] font-semibold leading-snug text-[var(--text-main)] transition-colors duration-500 group-hover:text-[var(--primary-ink)] max-lg:line-clamp-2 max-lg:min-h-[2lh] max-lg:whitespace-normal max-lg:text-[14px] sm:text-[17px] sm:max-lg:text-[15px]"
            >
              {name}
            </Link>
          </AppTooltip>
        </h3>

        {/* Mobile: chất liệu dưới tên, giá + nút giỏ dồn xuống đáy thẻ cho các thẻ cùng hàng thẳng nhau */}
        {subline ? <p className="mt-1 truncate text-xs text-[var(--text-light)] lg:hidden">{subline}</p> : null}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5 lg:hidden">
          <p className="min-w-0 leading-tight">
            <span className="block whitespace-nowrap text-[14px] font-semibold text-[var(--primary-ink)] sm:text-[15px]">{price}</span>
            {originalPrice ? (
              <span className="mt-0.5 flex items-baseline gap-1.5 whitespace-nowrap text-[11px]">
                <span className="text-[var(--text-light)]/70 line-through">{originalPrice}</span>
                {discountPercent > 0 ? (
                  <span className="font-semibold text-[var(--sale-gold)] [font-variant-numeric:lining-nums]">−{discountPercent}%</span>
                ) : null}
              </span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={handleAddToCart}
            aria-label={isCustom ? t('customTailor') : t('addToCart')}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--primary-color)] text-white shadow-[0_8px_18px_-8px_rgba(128,0,32,0.6)] transition-[scale,background-color] duration-300 hover:bg-[var(--bg-inverse)] active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
          >
            {isCustom ? <Scissors size={15} strokeWidth={1.7} /> : <ShoppingBag size={15} strokeWidth={1.7} />}
          </button>
        </div>

        {subline ? <p className="mt-1 hidden truncate text-[13px] text-[var(--text-light)] lg:block">{subline}</p> : null}

        {/* Desktop: giá bán */}
        <div className="mt-2.5 hidden lg:block">
          <p className="flex items-baseline gap-x-1.5 whitespace-nowrap text-[13px] sm:gap-x-2 sm:text-[15px]">
            <span className="font-semibold text-[var(--primary-ink)]">{price}</span>
            {originalPrice ? <span className="text-[11px] text-[var(--text-light)]/70 line-through sm:text-xs">{originalPrice}</span> : null}
            {discountPercent > 0 ? (
              <span className="text-[11px] font-semibold text-[var(--sale-gold)] [font-variant-numeric:lining-nums] sm:text-xs">−{discountPercent}%</span>
            ) : null}
          </p>
        </div>
      </div>
    </article>
  );
}

'use client';

import React, { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';
import { flyToCart } from '../utils/flyToCart';
import { CartActionIcon } from './CartActionIcon';
import { HeartToggle } from './HeartToggle';
import ProductGallery from './detail/ProductGallery';
import ProductInfo from './detail/ProductInfo';
import ProductReviews from './detail/ProductReviews';
import RelatedProducts from './detail/RelatedProducts';
import { QuickTailorDrawer } from './QuickTailorDrawer';
import { useProductDetail } from '../hooks/useProductDetail';
import { type DisplayProduct, type RelatedProductItem } from '../types/products.types';
import { type CatalogCard } from '../utils/catalogView';
import { type Locale } from '@repo/shared';
import { type CatalogReview } from '@repo/shared/catalog';

interface ProductDetailClientProps {
  product: DisplayProduct;
  card: CatalogCard;
  locale: Locale;
  galleryImages: string[];
  relatedProducts: RelatedProductItem[];
  reviews: CatalogReview[];
  reviewCount: number;
  /** Thông số bổ sung hiển thị phía dưới khu chính */
  extraDetailsSlot?: React.ReactNode;
  /** Bảng kích thước hiển thị như một đầu mục lớn phía trên Đánh giá của khách hàng */
  sizeGuideSlot?: React.ReactNode;
}

export function ProductDetailClient({
  product,
  card,
  locale,
  galleryImages,
  relatedProducts,
  reviews,
  reviewCount,
  extraDetailsSlot,
  sizeGuideSlot,
}: ProductDetailClientProps) {
  const t = useTranslations('Product');
  const router = useRouter();
  const {
    activeImageIndex,
    setActiveImageIndex,
    selectedColor,
    onColorSelect,
    selectedSize,
    setSelectedSize,
    quantity,
    setQuantity,
    isWishlisted,
    onWishlistToggle,
    onAddToCart,
    selectedPrice,
    canPurchase,
    selectableSizes,
  } = useProductDetail(product, galleryImages);
  const galleryFrameRef = useRef<HTMLDivElement>(null);
  const [tailorDrawerOpen, setTailorDrawerOpen] = useState(false);
  const currentImageSrc = galleryImages[activeImageIndex] || product.imageSrc;
  const isCustomProduct = product.purchaseType === 'custom';

  /** Thêm vào giỏ thành công -> ảnh đang xem bay vào icon giỏ trên header */
  const handleAddToCart = () => {
    const added = onAddToCart();
    if (added) flyToCart(currentImageSrc, galleryFrameRef.current);
    return added;
  };

  /** Mua ngay (hàng có sẵn): thêm biến thể đang chọn vào giỏ rồi chuyển thẳng sang thanh toán */
  const handleBuyNow = () => {
    if (onAddToCart()) {
      router.push('/checkout');
    }
  };

  /** Cuộn mượt xuống mục đánh giá bên dưới */
  const scrollToReviews = () => {
    document.getElementById('product-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /** Cuộn mượt xuống mục bảng kích thước bên dưới */
  const scrollToSizeGuide = () => {
    document.getElementById('product-size-guide')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      {/* Bố cục 2 cột thoáng rộng: Ảnh sản phẩm (trái) & Thông tin + Chọn mua (phải) */}
      <div className="product-detail-hero">
        <ProductGallery
          galleryImages={galleryImages}
          activeImageIndex={activeImageIndex}
          onActiveImageIndexChange={setActiveImageIndex}
          productName={product.name}
          imageAlt={product.imageAlt}
          defaultImageSrc={product.imageSrc}
          imageFrameRef={galleryFrameRef}
          isSticky={false}
          fillHeight
          topRightSlot={
            <div className="flex items-center gap-0.5">
              {!isCustomProduct ? (
                <CartActionIcon
                  disabled={!canPurchase}
                  onAdd={handleAddToCart}
                  label={t('addToCart')}
                />
              ) : null}
              <HeartToggle
                active={isWishlisted}
                onToggle={onWishlistToggle}
                labelOn={t('removeFromWishlist')}
                labelOff={t('addToWishlist')}
              />
            </div>
          }
        />

        <ProductInfo
          product={product}
          locale={locale}
          selectedColor={selectedColor}
          onColorSelect={onColorSelect}
          selectedSize={selectedSize}
          onSizeSelect={setSelectedSize}
          quantity={quantity}
          onQuantityChange={setQuantity}
          onAddToCart={handleAddToCart}
          onBuyNow={handleBuyNow}
          onCustomTailor={() => setTailorDrawerOpen(true)}
          hideSpecs
          hideAddToCart={!isCustomProduct}
          reviewCount={reviewCount}
          currentImageSrc={currentImageSrc}
          selectedPrice={selectedPrice}
          canPurchase={canPurchase}
          selectableSizes={selectableSizes}
          onShowReviews={scrollToReviews}
          onShowSizeGuide={sizeGuideSlot ? scrollToSizeGuide : undefined}
        />
      </div>

      {extraDetailsSlot}

      {/* Bảng kích thước — đầu mục lớn nằm ngay phía trên Đánh giá của khách hàng */}
      {sizeGuideSlot ? (
        <section
          id="product-size-guide"
          aria-label={t('details.sizeGuide')}
          className="mt-14 scroll-mt-32 border-t border-(--border) pt-12 sm:mt-16 sm:pt-14"
        >
          <h2 className="mb-5 font-(family-name:--font-playfair) text-2xl font-semibold text-(--text-main)">
            {t('details.sizeGuide')}
          </h2>
          {sizeGuideSlot}
        </section>
      ) : null}

      {/* Đánh giá & bình luận */}
      <ProductReviews
        slug={product.slug ?? product.id}
        locale={locale}
        initialReviews={reviews}
        initialReviewCount={reviewCount}
        initialRating={product.rating}
      />

      {/* Sản phẩm liên quan */}
      {relatedProducts.length > 0 && <RelatedProducts relatedProducts={relatedProducts} title={product.related} />}

      {/* Drawer đặt may nhanh khi bấm "Đặt may đo" */}
      <QuickTailorDrawer
        product={tailorDrawerOpen ? card : null}
        locale={locale}
        initialColor={selectedColor}
        onClose={() => setTailorDrawerOpen(false)}
      />
    </>
  );
}

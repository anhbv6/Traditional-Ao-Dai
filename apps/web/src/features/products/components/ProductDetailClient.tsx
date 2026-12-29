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
import { ProductSpecsNote } from './detail/ProductSpecsNote';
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
  /** Thông số bổ sung (các món trong bộ) hiển thị phía dưới khu chính */
  extraDetailsSlot?: React.ReactNode;
  /** Nội dung bảng kích thước hiển thị bên trong hộp thoại */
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

  return (
    <>
      <div className="product-detail-shell">
        {/* Khối chính bên trái: Ảnh + Thông tin (bằng chiều cao nhau trọn 1 màn) + Đánh giá */}
        <div className="min-w-0">
          <div className="product-detail-hero">
            {/* Cột trái: Ảnh sản phẩm cố định bề rộng cột & co giãn chiều cao bằng cột thông tin */}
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

            {/* Cột giữa: Nội dung sản phẩm + bảng kích thước đặt trực tiếp tại chỗ */}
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
              inlineSizeGuide={sizeGuideSlot}
              hideSpecs
              hideAddToCart={!isCustomProduct}
              reviewCount={reviewCount}
              currentImageSrc={currentImageSrc}
              selectedPrice={selectedPrice}
              canPurchase={canPurchase}
              selectableSizes={selectableSizes}
              onShowReviews={scrollToReviews}
            />
          </div>

          {/* Màn nhỏ (< 1140px): phiếu thông số hiện gọn ngay dưới thông tin sản phẩm */}
          <div className="product-detail-note-mobile">
            <ProductSpecsNote product={product} className="w-full" />
          </div>
        </div>

        {/* Cột phải (≥ 1140px): Phiếu thông số kiểu hóa đơn chỉ nằm cạnh khối sản phẩm phía trên */}
        <div className="product-detail-note-desktop">
          <ProductSpecsNote product={product} className="w-full" />
        </div>
      </div>

      {/* Thông số bổ sung (VD các món trong bộ) — trải đủ chiều rộng khung trang */}
      {extraDetailsSlot}

      {/* Đánh giá & bình luận — trải đủ chiều rộng khung trang, phiếu thông số không trôi xuống vùng này */}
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

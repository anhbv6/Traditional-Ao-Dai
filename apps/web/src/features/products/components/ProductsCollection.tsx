'use client';

import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import {
  type CatalogCollection,
  type CatalogListQuery,
  type CatalogPaginationMeta,
  type CatalogProduct,
  type PublicProductFilters,
} from '@repo/shared/catalog';
import { cn } from '@/lib/utils';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { ProductCard } from './ProductCard';
import { ProductsHeader } from './ProductsHeader';
import { ProductMobileFilterSheet } from './ProductMobileFilterSheet';
import { ProductsToolbar } from './ProductsToolbar';
import { ProductListControls } from './ProductListControls';
import { QuickTailorDrawer } from './QuickTailorDrawer';
import { ActionButton } from '@/components/shared/ActionButton';
import { ActiveFilters, FilterSidebar } from './FilterSidebar';
import { useProducts } from '../hooks/useProducts';
import { type GridSize } from '../types/products.types';
import { type CatalogCard } from '../utils/catalogView';
import { parseVndString } from '@/features/cart';

const gridClassName: Record<GridSize, string> = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-3 xl:grid-cols-4',
  5: 'lg:grid-cols-4 xl:grid-cols-5',
};

interface ProductsCollectionProps {
  initialProducts: CatalogProduct[];
  initialCollections: CatalogCollection[];
  initialMeta: CatalogPaginationMeta;
  initialFilters: PublicProductFilters;
  initialQuery: CatalogListQuery;
  serverNowIso: string;
}

export function ProductsCollection({
  initialProducts,
  initialCollections,
  initialMeta,
  initialFilters,
  initialQuery,
  serverNowIso,
}: ProductsCollectionProps) {
  const t = useTranslations('ProductsPage');
  const tc = useTranslations('Common');

  const {
    locale,
    filters,
    collections,
    isFetching,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedCollections,
    setSelectedCollections,
    selectedPurchaseTypes,
    setSelectedPurchaseTypes,
    selectedColors,
    setSelectedColors,
    selectedMaterials,
    setSelectedMaterials,
    selectedSizes,
    setSelectedSizes,
    selectedAttributes,
    setSelectedAttributes,
    onSaleOnly,
    setOnSaleOnly,
    priceLimit,
    priceCeiling,
    setPriceLimit,
    sortKey,
    setSortKey,
    gridSize,
    setGridSize,
    productListTopRef,
    visibleProducts,
    meta,
    pageCount,
    safePage,
    pageSize,
    resetPage,
    resetPageAndScroll,
    setPageAndScroll,
    toggleValue,
    activeFilterCount,
    clearFilters,
  } = useProducts({ initialProducts, initialCollections, initialMeta, initialFilters, initialQuery });

  const catalogTotalCount = filters.categories.reduce((sum, root) => sum + root.count, 0);
  const hasActiveFilters = activeFilterCount > 0 || searchQuery.trim().length > 0;
  const [tailoringProduct, setTailoringProduct] = useState<CatalogCard | null>(null);

  const renderPaginationItems = () => {
    const pages: (number | 'start' | 'end')[] = [1];
    if (safePage > 3) pages.push('start');
    for (let i = Math.max(2, safePage - 1); i <= Math.min(pageCount - 1, safePage + 1); i++) pages.push(i);
    if (safePage < pageCount - 2) pages.push('end');
    if (pageCount > 1) pages.push(pageCount);

    return pages.map((page) =>
      typeof page === 'number' ? (
        <PaginationItem key={page}>
          <PaginationLink
            onClick={() => setPageAndScroll(page)}
            isActive={safePage === page}
            className={cn(
              'cursor-pointer rounded-none border-0 bg-transparent font-[family-name:var(--font-playfair)] text-[15px]',
              safePage === page
                ? 'bg-transparent text-[var(--primary-ink)] shadow-[inset_0_-1px_0_var(--primary-color)] hover:bg-transparent'
                : 'text-[var(--text-light)] hover:bg-transparent hover:text-[var(--primary-ink)]'
            )}
          >
            {page}
          </PaginationLink>
        </PaginationItem>
      ) : (
        <PaginationItem key={`ellipsis-${page}`}>
          <PaginationEllipsis />
        </PaginationItem>
      )
    );
  };

  // Props bộ lọc dùng chung cho cột lọc desktop, sheet lọc mobile và các thẻ đang lọc trên thanh công cụ
  const filterProps = {
    locale,
    filters,
    selectedCategory,
    setSelectedCategory,
    selectedCollections,
    setSelectedCollections,
    selectedPurchaseTypes,
    setSelectedPurchaseTypes,
    selectedColors,
    setSelectedColors,
    selectedMaterials,
    setSelectedMaterials,
    selectedSizes,
    setSelectedSizes,
    selectedAttributes,
    setSelectedAttributes,
    onSaleOnly,
    setOnSaleOnly,
    priceLimit,
    priceCeiling,
    setPriceLimit,
    onFilterChange: resetPageAndScroll,
    toggleValue,
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    // Chỉ đặt lại về trang 1 khi gõ tìm kiếm, không ép cuộn trang làm giật khi đang nhập
    resetPage();
  };

  const listControls = (
    <ProductListControls
      sizes={filters.sizes}
      selectedSizes={selectedSizes}
      onSizeChange={(nextSizes) => {
        setSelectedSizes(nextSizes);
        resetPageAndScroll();
      }}
      sortKey={sortKey}
      onSortChange={(key) => {
        setSortKey(key);
        resetPageAndScroll();
      }}
      gridSize={gridSize}
      onGridSizeChange={(size) => {
        setGridSize(size);
        resetPageAndScroll();
      }}
    />
  );

  const totalCount = meta.totalItems;
  const rangeFrom = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeTo = Math.min(safePage * pageSize, totalCount);
  const summaryText =
    totalCount > pageSize
      ? t('collection.showingRange', { from: rangeFrom, to: rangeTo, total: totalCount })
      : t('collection.foundCount', { count: totalCount });

  return (
    <div>
      <ProductsHeader
        locale={locale}
        filters={filters}
        collections={collections}
        serverNowIso={serverNowIso}
        selectedCategory={selectedCategory}
        selectedCollections={selectedCollections}
        searchQuery={searchQuery}
        onSaleOnly={onSaleOnly}
        onResetToAll={clearFilters}
        onSelectCategory={(slug) => {
          setSelectedCategory(slug);
          resetPageAndScroll();
        }}
        onSelectCollection={(slug) => {
          setSelectedCollections([slug]);
          resetPageAndScroll();
        }}
        onClearCollections={() => {
          setSelectedCollections([]);
          resetPageAndScroll();
        }}
      />

      <div className="mt-5 grid gap-10 sm:mt-6 lg:grid-cols-[264px_1fr] lg:items-start lg:gap-12 xl:gap-14">
      <FilterSidebar {...filterProps} searchQuery={searchQuery} onSearchChange={handleSearchChange} />

      <div className="min-w-0 lg:min-h-[calc(100dvh-var(--site-header-h))]">
        {/* Mốc cuộn khi đổi bộ lọc / phân trang, và đích của liên kết `#product-list` từ banner sự kiện */}
        <div id="product-list" ref={productListTopRef} className="scroll-mt-20" />
        <ProductsToolbar
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          summaryText={summaryText}
          hasActiveFilters={hasActiveFilters}
          activeFiltersSlot={
            <ActiveFilters
              {...filterProps}
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onClearAll={clearFilters}
            />
          }
          endSlot={listControls}
          filterSlot={
            <ProductMobileFilterSheet
              {...filterProps}
              activeFilterCount={activeFilterCount}
              onClearAll={clearFilters}
              resultCount={totalCount}
            />
          }
        />

        {/* Mobile: số lượng + sắp xếp. Desktop khi đang lọc: dòng đếm nhẹ tách thoáng phía trên lưới */}
        <div
          className={cn(
            'flex items-center justify-between gap-4 py-3.5',
            hasActiveFilters ? 'lg:py-4' : 'lg:hidden'
          )}
        >
          <p className="text-xs text-[var(--text-light)] lg:text-sm">{summaryText}</p>
          <div className="lg:hidden">{listControls}</div>
        </div>

        <div className={cn(!hasActiveFilters && 'lg:pt-6')}>
          {visibleProducts.length > 0 ? (
            <MotionConfig reducedMotion="user">
              <motion.div
                layout
                aria-busy={isFetching}
                className={cn(
                  'grid grid-cols-2 gap-x-3 gap-y-5 transition-opacity duration-200 sm:gap-x-5 sm:gap-y-7 md:grid-cols-3 lg:gap-x-6 lg:gap-y-12',
                  gridClassName[gridSize],
                  isFetching && 'opacity-65'
                )}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {visibleProducts.map((product, index) => (
                    <motion.div
                      key={product.id}
                      layout
                      initial={{ opacity: 0, y: 28 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.25 } }}
                      transition={{
                        layout: { type: 'spring', stiffness: 260, damping: 32 },
                        opacity: { duration: 0.5, delay: Math.min(index, 11) * 0.03 },
                        y: { duration: 0.65, delay: Math.min(index, 11) * 0.03, ease: [0.22, 1, 0.36, 1] },
                      }}
                    >
                      <ProductCard
                        priority={index < gridSize}
                        imageSrc={product.imageSrc}
                        hoverImageSrc={product.hoverImageSrc}
                        imageAlt={product.imageAlt}
                        name={product.name[locale]}
                        description={product.description[locale]}
                        price={product.price[locale]}
                        priceValue={product.numericPrice}
                        slug={product.id}
                        originalPrice={product.originalPrice?.[locale]}
                        originalPriceValue={
                          product.originalPrice ? parseVndString(product.originalPrice.vi) : undefined
                        }
                        colorSwatches={product.colors}
                        sizes={product.sizes}
                        material={locale === 'en' ? product.materialEn || product.material : product.material}
                        purchaseType={product.purchaseType}
                        productHref={`/products/${product.id}`}
                        onCustomTailor={product.purchaseType === 'custom' ? () => setTailoringProduct(product) : undefined}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            </MotionConfig>
          ) : (
            <div className="border-y border-[var(--border)] py-20 text-center">
              <p className="font-[family-name:var(--font-playfair)] text-2xl font-semibold text-[var(--text-main)]">
                {t('collection.emptyTitle')}
              </p>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[var(--text-light)]">
                {t(catalogTotalCount > 0 ? 'collection.emptyDescription' : 'collection.noPublishedProducts')}
              </p>
              <div className="mx-auto mt-6 max-w-md [&_div]:justify-center [&_ul]:justify-center">
                <ActiveFilters {...filterProps} searchQuery={searchQuery} onSearchChange={handleSearchChange} />
              </div>
              {catalogTotalCount > 0 && (
                <ActionButton variant="confirm" size="md" onClick={clearFilters} className="mt-8">
                  {t('collection.clearFilters')}
                </ActionButton>
              )}
            </div>
          )}
        </div>

        {pageCount > 1 ? (
          <Pagination className="mt-12 border-t border-[var(--border)] pt-6 sm:mt-16 sm:pt-8">
            <PaginationContent className="gap-1">
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => safePage > 1 && setPageAndScroll(safePage - 1)}
                  text={tc('previous')}
                  className={cn(
                    'cursor-pointer rounded-none border-0 bg-transparent text-[var(--text-main)] hover:bg-transparent hover:text-[var(--primary-ink)]',
                    safePage === 1 && 'pointer-events-none opacity-40'
                  )}
                />
              </PaginationItem>
              {renderPaginationItems()}
              <PaginationItem>
                <PaginationNext
                  onClick={() => safePage < pageCount && setPageAndScroll(safePage + 1)}
                  text={tc('next')}
                  className={cn(
                    'cursor-pointer rounded-none border-0 bg-transparent text-[var(--text-main)] hover:bg-transparent hover:text-[var(--primary-ink)]',
                    safePage === pageCount && 'pointer-events-none opacity-40'
                  )}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        ) : null}
      </div>
      </div>

      <QuickTailorDrawer product={tailoringProduct} locale={locale} onClose={() => setTailoringProduct(null)} />
    </div>
  );
}

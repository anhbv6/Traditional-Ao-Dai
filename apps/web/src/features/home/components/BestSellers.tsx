'use client';

import React, { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { SectionHeading } from './SectionHeading';
import { ProductCard, toCatalogCard } from '@/features/products';
import { type CatalogProduct } from '@repo/shared/catalog';
import { containerClassName } from '@/components/layout/Container';

const VISIBLE_COUNT = 4;

/**
 * Chỉ hiển thị 4 sản phẩm + tab chọn theo dịp: ít lựa chọn hơn giúp dễ quyết định,
 * thao tác bấm tab khiến khách tương tác (và ở lại) lâu hơn so với lưới 8 sản phẩm tĩnh.
 */
export function BestSellers({ catalog }: { catalog: CatalogProduct[] }) {
  const t = useTranslations('HomePage.bestSellers');
  const locale = useLocale() as 'vi' | 'en';
  const [activeTab, setActiveTab] = useState<string>('all');
  const categories = Array.from(new Map(catalog.map(({ category }) => [category.slug, category])).values()).slice(0, 3);
  const tabs = [{ key: 'all', label: t('tabs.all') }, ...categories.map((category) => ({ key: category.slug, label: category[locale] }))];
  const products = catalog
    .filter((product) => activeTab === 'all' || product.category.slug === activeTab)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.soldCount - a.soldCount)
    .slice(0, VISIBLE_COUNT)
    .map(toCatalogCard);

  return (
    <section className="bg-[var(--bg-card)] py-(--section-y)">
      <div className={containerClassName()}>
        <SectionHeading index="02" eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />

        <div role="tablist" aria-label={t('eyebrow')} className="-mx-(--page-gutter) -mt-2 mb-8 flex justify-start gap-0 overflow-x-auto px-(--page-gutter) [scrollbar-width:none] sm:mx-0 sm:mb-10 sm:justify-center sm:gap-2 sm:px-0 [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab) => {
            const isActive = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'relative shrink-0 cursor-pointer whitespace-nowrap px-3 py-2 text-[11px] font-semibold uppercase tracking-[1.5px] transition-colors duration-300 sm:px-4 sm:text-xs sm:tracking-[2px]',
                  isActive ? 'text-[var(--primary-ink)]' : 'text-[var(--text-light)] hover:text-[var(--primary-ink)]',
                )}
              >
                {tab.label}
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-3 -bottom-px h-px sm:inset-x-4 origin-center bg-[var(--primary-color)] transition-transform duration-300',
                    isActive ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </button>
            );
          })}
        </div>

        <div key={activeTab} role="tabpanel" className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4 xl:gap-x-8">
          {products.map((product, index) => (
            <div key={product.id} className="animate-fade-in-soft" style={{ animationDelay: `${index * 120}ms` }}>
              <ProductCard
                imageSrc={product.imageSrc}
                hoverImageSrc={product.hoverImageSrc}
                imageAlt={product.imageAlt}
                name={product.name[locale]}
                description={product.description[locale]}
                price={product.price[locale]}
                priceValue={product.numericPrice}
                slug={product.id}
                originalPrice={product.originalPrice?.[locale]}
                chooseVariant
                colorSwatches={product.colors}
                sizes={product.sizes}
                material={product.material}
                purchaseType={product.purchaseType}
                productHref={`/products/${product.id}`}
              />
            </div>
          ))}
        </div>

        <div className="mt-10 flex justify-center sm:mt-14">
          <Link
            href="/products"
            className="group inline-flex items-center gap-3 border-b border-[var(--primary-color)]/40 pb-1 text-xs font-semibold uppercase tracking-[2px] text-[var(--primary-ink)] transition-colors hover:border-[var(--primary-color)]"
          >
            {t('viewAll')}
            <ArrowRight size={15} strokeWidth={1.6} className="transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}
export default BestSellers;

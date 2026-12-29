'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Reveal } from '@/components/shared/Reveal';
import { PageIntro, type PageIntroCrumb } from '@/components/shared/PageIntro';
import { SectionOrnament } from '@/components/shared/SectionOrnament';

import { useNews } from '../hooks/useNews';
import { NewsCard } from './NewsCard';
import { type MockArticle } from '../types/news.types';

/** Tiêu đề mỗi khối: cỡ chữ tinh gọn, họa tiết mảnh bên dưới */
function SectionTitle({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="mb-6">
      <div className="flex items-end justify-between gap-4 pb-2.5">
        <h2 className="font-[family-name:var(--font-playfair)] text-xl font-semibold text-[var(--primary-ink)] sm:text-[1.375rem]">{title}</h2>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="group inline-flex shrink-0 cursor-pointer items-center gap-1.5 pb-0.5 text-[11px] font-semibold uppercase tracking-[1.8px] text-[var(--text-light)] transition-colors hover:text-[var(--primary-ink)]"
          >
            {actionLabel}
            <ArrowRight size={13} strokeWidth={1.6} className="transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        ) : null}
      </div>
      <SectionOrnament fullWidth />
    </div>
  );
}

export function NewsClient({ initialArticles }: { initialArticles?: MockArticle[] }) {
  const t = useTranslations('NewsPage');
  const tc = useTranslations('Common');
  const {
    selectedCategory,
    articles,
    filteredArticles,
    heroArticle,
    latestNewsArticles,
    leftLatestArticle,
    rightLatestArticles,
    trendsArticles,
    guidesArticles,
    handleCategoryChange,
    locale,
  } = useNews(initialArticles);

  const categoryTabs = Array.from(
    new Map(
      articles
        .filter((article): article is MockArticle & { categoryCode: string } => Boolean(article.categoryCode && article.category[locale]))
        .map((article) => [article.categoryCode, article.category[locale]])
    ).entries()
  ).map(([key, label]) => ({ key, label }));

  const categories = [{ key: 'all', label: t('categories.all') }, ...categoryTabs];
  const showCategoryNav = categoryTabs.length > 0;

  const activeCategoryLabel =
    selectedCategory !== 'all' ? categories.find((item) => item.key === selectedCategory)?.label : null;

  const crumbs: PageIntroCrumb[] = activeCategoryLabel
    ? [
        { key: 'home', label: tc('home'), href: '/' },
        { key: 'news', label: t('eyebrow'), onClick: () => handleCategoryChange('all') },
        { key: `cat-${selectedCategory}`, label: activeCategoryLabel },
      ]
    : [
        { key: 'home', label: tc('home'), href: '/' },
        { key: 'news', label: t('eyebrow') },
      ];

  return (
    <div>
      <PageIntro
        crumbs={crumbs}
        title={activeCategoryLabel ?? t('title')}
        subtitle={activeCategoryLabel ? null : t('subtitle')}
        className="mb-6 sm:mb-7"
      />

      {showCategoryNav ? (
        <nav aria-label={t('eyebrow')} className="mb-8 border-y border-[var(--border)]">
          <div className="flex w-full items-center justify-start gap-2 overflow-x-auto px-1 [scrollbar-width:none] md:justify-center md:gap-4 [&::-webkit-scrollbar]:hidden">
            {categories.map(({ key, label }) => {
              const isActive = selectedCategory === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleCategoryChange(key)}
                  className={cn(
                    'relative cursor-pointer whitespace-nowrap px-4 py-3.5 text-[11px] font-semibold uppercase tracking-[1.8px] transition-colors duration-300',
                    isActive ? 'text-[var(--primary-ink)]' : 'text-[var(--text-light)] hover:text-[var(--primary-ink)]'
                  )}
                >
                  {label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-x-4 -bottom-px h-0.5 origin-center bg-[var(--primary-color)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    )}
                  />
                </button>
              );
            })}
          </div>
        </nav>
      ) : null}

      {filteredArticles.length > 0 ? (
        <div key={selectedCategory}>
          {heroArticle && (
            <section className="mb-12 sm:mb-14">
              <NewsCard
                variant="featured"
                article={heroArticle}
                locale={locale}
                priority
                badge={heroArticle.isFeatured ? t('featured') : undefined}
                actionLabel={t('readArticle')}
              />
            </section>
          )}

          {latestNewsArticles.length > 0 && (
            <Reveal className="mb-12 sm:mb-14">
              <SectionTitle
                title={t('sections.latestNews')}
                actionLabel={selectedCategory !== 'all' ? t('viewAll') : undefined}
                onAction={selectedCategory !== 'all' ? () => handleCategoryChange('all') : undefined}
              />

              <div className={cn('grid gap-6 lg:gap-7', rightLatestArticles.length > 0 && 'lg:grid-cols-2')}>
                {leftLatestArticle && (
                  <NewsCard
                    variant="overlay"
                    article={leftLatestArticle}
                    locale={locale}
                    badge={leftLatestArticle.isFeatured ? t('featured') : undefined}
                  />
                )}

                {rightLatestArticles.length > 0 ? (
                  <div className="flex flex-col divide-y divide-[var(--border)]">
                    {rightLatestArticles.map((article) => (
                      <NewsCard key={article.id} variant="horizontal" article={article} locale={locale} className="flex-1 py-4 first:pt-0 last:pb-0 sm:py-5" />
                    ))}
                  </div>
                ) : null}
              </div>
            </Reveal>
          )}

          {trendsArticles.length > 0 && (
            <Reveal className="mb-12 sm:mb-14">
              <SectionTitle title={t('sections.trendsStyle')} />

              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-7">
                {trendsArticles.map((article) => (
                  <NewsCard
                    key={article.id}
                    variant="portrait"
                    article={article}
                    locale={locale}
                    badge={article.isFeatured ? t('featured') : undefined}
                  />
                ))}
              </div>
            </Reveal>
          )}

          {guidesArticles.length > 0 && (
            <Reveal className="mb-12">
              <SectionTitle title={t('sections.guidesLife')} />

              <div className="grid gap-x-7 md:grid-cols-2 lg:grid-cols-3">
                {guidesArticles.map((article) => (
                  <NewsCard
                    key={article.id}
                    variant="compact"
                    article={article}
                    locale={locale}
                    showDescription
                    className="border-t border-[var(--border)] py-4 first:border-t-0 sm:py-5 md:nth-2:border-t-0 lg:nth-3:border-t-0"
                  />
                ))}
              </div>
            </Reveal>
          )}
        </div>
      ) : (
        <div className="mb-16 border border-[var(--border)] bg-[var(--bg-card)] py-16 text-center">
          <p className="text-sm text-[var(--text-light)]">{t('noArticles')}</p>
        </div>
      )}
    </div>
  );
}

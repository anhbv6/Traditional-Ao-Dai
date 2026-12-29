"use client";

import React, { useMemo, useRef } from "react";
import { MotionConfig } from "motion/react";
import { type ArticleContentBlock, type CatalogCollection } from "@repo/shared/catalog";
import { useRouter } from "@/i18n/routing";
import { CollectionBannerCarousel } from "@/features/products";
import { type MockArticle } from "../types/news.types";
import { useNewsDetail } from "../hooks/useNewsDetail";
import { useArticleEngagement } from "../hooks/useArticleEngagement";
import {
  type PublicArticleComment,
  type PublicArticleStats,
  type PublicArticleViewer,
} from "../api/publicNews.api";
import { NewsHeader } from "./detail/NewsHeader";
import { NewsBody } from "./detail/NewsBody";
import { NewsToc } from "./detail/NewsToc";
import { NewsShare } from "./detail/NewsShare";
import { NewsEngagement } from "./detail/NewsEngagement";
import { NewsPrevNext } from "./detail/NewsPrevNext";
import { ReadingProgress } from "./detail/ReadingProgress";
import { RelatedNewsSidebar } from "./detail/RelatedNewsSidebar";
import { NEWS_BLOCK_CLASS } from "./detail/newsBlock";

interface NewsDetailProps {
  article: MockArticle;
  similarArticles: MockArticle[];
  previousArticle: MockArticle | null;
  nextArticle: MockArticle | null;
  blocks: ArticleContentBlock[];
  collections: CatalogCollection[];
  stats: PublicArticleStats;
  viewer: PublicArticleViewer;
  comments: PublicArticleComment[];
}

/**
 * Trang chi tiết bài viết — bố cục 3 cột tràn rộng (`width="full"` ở page):
 * - Cột trái (xl+): Mục lục → Chia sẻ, bám dưới breadcrumb dính.
 * - Cột giữa: bài viết liền mạch (đầu bài + ảnh bìa + thân bài) → banner bộ sưu tập thật → đánh giá & bình luận → bài trước/sau.
 * - Cột phải (lg+): Bài viết liên quan sát lề phải, bám dưới breadcrumb dính.
 */
export function NewsDetail({
  article,
  similarArticles,
  previousArticle,
  nextArticle,
  blocks,
  collections,
  stats,
  viewer,
  comments,
}: NewsDetailProps) {
  const { loc, authorName, fullDate } = useNewsDetail(article);
  const router = useRouter();
  const bodyRef = useRef<HTMLDivElement>(null);
  const title = article.title[loc];

  const engagement = useArticleEngagement({
    slug: article.slug,
    locale: loc,
    initialStats: stats,
    initialViewer: viewer,
    initialComments: comments,
  });

  const tocSections = useMemo(() => {
    const sections: { id: string; heading: string }[] = [];
    for (const block of blocks) {
      if (block.type === "heading") {
        sections.push({ id: `section-${sections.length + 1}`, heading: block.text });
      }
    }
    return sections;
  }, [blocks]);

  return (
    <MotionConfig reducedMotion="user">
      <ReadingProgress targetRef={bodyRef} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8 xl:grid-cols-[220px_minmax(0,1fr)_300px] 2xl:grid-cols-[240px_minmax(0,1fr)_320px]">
        <aside className="hidden xl:block">
          <div className="sticky top-[calc(var(--site-header-h)+3.5rem)] space-y-8">
            <NewsToc sections={tocSections} variant="sidebar" />
            <NewsShare title={title} layout="column" />
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {/* Nối liền đầu bài, ảnh bìa và thân bài trong cùng một khối */}
          <div ref={bodyRef} className={NEWS_BLOCK_CLASS}>
            <NewsHeader article={article} authorName={authorName} fullDate={fullDate} loc={loc} />

            <div className="xl:hidden">
              <NewsToc sections={tocSections} variant="inline" />
            </div>

            <NewsBody blocks={blocks} />

            {/* Màn nhỏ (< xl): giữ thanh Chia sẻ cuối bài */}
            <div className="mt-8 border-t border-[var(--border)] pt-5 xl:hidden">
              <NewsShare title={title} />
            </div>
          </div>

          {collections.length > 0 ? (
            <CollectionBannerCarousel
              collections={collections}
              locale={loc}
              activeCollectionSlug={null}
              headingAs="h2"
              onSelectCollection={(slug) => router.push(`/products?collection=${encodeURIComponent(slug)}`)}
              onClearCollection={() => router.push("/products")}
            />
          ) : null}

          <NewsEngagement engagement={engagement} />

          <NewsPrevNext previous={previousArticle} next={nextArticle} loc={loc} />
        </div>

        <aside className="min-w-0">
          <div className="lg:sticky lg:top-[calc(var(--site-header-h)+3.5rem)]">
            <RelatedNewsSidebar articles={similarArticles} loc={loc} />
          </div>
        </aside>
      </div>
    </MotionConfig>
  );
}

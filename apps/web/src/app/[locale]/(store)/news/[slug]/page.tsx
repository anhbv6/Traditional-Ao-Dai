import { cache } from "react";
import { notFound } from "next/navigation";
import { parseArticleContent } from "@repo/shared/catalog";
import { Container } from "@/components/layout/Container";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { fetchPublicArticle, fetchPublicArticles, NewsDetail } from "@/features/news";
import { fetchPublicCatalogPage } from "@/features/products";
import { ClientMessages, CLIENT_NAMESPACES } from "@/i18n/ClientMessages";

type Props = { params: Promise<{ slug: string; locale: "vi" | "en" }> };
const getArticle = cache(fetchPublicArticle);

export async function generateMetadata({ params }: Props) {
  const { slug, locale } = await params;
  const result = await getArticle(slug, locale);
  if (!result) notFound();
  const { article } = result;
  return {
    title: article.title[locale],
    description: article.description[locale],
    openGraph: { type: "article", images: [article.imageSrc] },
  };
}

export default async function NewsDetailPage({ params }: Props) {
  const { slug, locale } = await params;
  const [result, list, collections] = await Promise.all([
    getArticle(slug, locale),
    fetchPublicArticles(locale),
    fetchPublicCatalogPage({ limit: 1, includeFilters: false })
      .then((res) => res.data.collections.filter((item) => Boolean(item.bannerImage || item.image)))
      .catch(() => []),
  ]);
  if (!result) notFound();
  const { article, stats, viewer, comments } = result;
  const index = list.findIndex((item) => item.id === article.id);
  const others = list.filter((item) => item.id !== article.id);
  const related = [
    ...others.filter((item) => article.categoryCode && item.categoryCode === article.categoryCode),
    ...others.filter((item) => !article.categoryCode || item.categoryCode !== article.categoryCode),
  ].slice(0, 5);
  const blocks = parseArticleContent(result.content);

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.newsDetail}>
      <article className="pb-(--page-y) pt-2 sm:pt-3">
        {/* Thanh đường dẫn bám dưới header và thu gọn đúng khổ container chuẩn (không tràn ra mép màn hình) */}
        <div className="sticky top-(--site-header-h) z-30 mb-4 bg-[var(--bg-main)]/95 py-2.5 backdrop-blur-sm">
          <Container spacing="none">
            <Breadcrumbs lastLabel={article.title[locale]} className="mb-0" />
          </Container>
        </div>

        {/* Nội dung 3 cột mở rộng toàn khung để Mục lục và Bài viết liên quan nằm gọn hai bên lề */}
        <Container width="full" spacing="none">
          <NewsDetail
            key={article.id}
            article={article}
            similarArticles={related}
            previousArticle={index > 0 ? list[index - 1] : null}
            nextArticle={index >= 0 ? (list[index + 1] ?? null) : null}
            blocks={blocks}
            collections={collections}
            stats={stats}
            viewer={viewer}
            comments={comments}
          />
        </Container>
      </article>
    </ClientMessages>
  );
}

import { cache } from "react";
import { notFound } from "next/navigation";
import { parseArticleContent } from "@repo/shared/catalog";
import { Container } from "@/components/layout/Container";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { fetchPublicArticle, fetchPublicArticles, getArticleCategoryKey, NewsDetail } from "@/features/news";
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
  const [result, list] = await Promise.all([getArticle(slug, locale), fetchPublicArticles(locale)]);
  if (!result) notFound();
  const { article, comments } = result;
  const index = list.findIndex((item) => item.id === article.id);
  const others = list.filter((item) => item.id !== article.id);
  const related = [
    ...others.filter((item) => item.categoryCode === article.categoryCode),
    ...others.filter((item) => item.categoryCode !== article.categoryCode),
  ].slice(0, 5);
  const sections: { id: string; heading: string; paragraphs: string[] }[] = [];
  const intro: string[] = [];
  for (const block of parseArticleContent(result.content)) {
    if (block.type === "heading")
      sections.push({ id: `section-${sections.length + 1}`, heading: block.text, paragraphs: [] });
    else (sections.at(-1)?.paragraphs ?? intro).push(block.type === "quote" ? `> ${block.text}` : block.text);
  }
  const content = { intro: intro.join("\n\n"), sections, quote: { text: "", author: "" } };

  return (
    <ClientMessages namespaces={CLIENT_NAMESPACES.newsDetail}>
      <Container as="article" width="full">
        <Breadcrumbs lastLabel={article.title[locale]} />
        <div className="mt-6 sm:mt-8">
          <NewsDetail
            key={article.id}
            article={article}
            similarArticles={related}
            previousArticle={index > 0 ? list[index - 1] : null}
            nextArticle={index >= 0 ? (list[index + 1] ?? null) : null}
            content={content}
            categoryKey={getArticleCategoryKey(article.category.en)}
            comments={comments}
          />
        </div>
      </Container>
    </ClientMessages>
  );
}

import { prisma } from "../../../core/server/db.server";
import {
  type AdminArticle,
  type AdminArticleCategory,
  type AdminArticleRow,
  type AdminFaq,
  type AdminFaqTopic,
  type ArticleEditorData,
  type CmsBoardData,
} from "../types/cms.types";
import { countWords } from "../utils/cmsRules";

type ArticleRecord = Awaited<ReturnType<typeof findArticles>>[number];
type CategoryMap = ReadonlyMap<string, AdminArticleCategory>;

const findArticles = (where: { id?: string } = {}) =>
  prisma.article.findMany({
    where,
    include: { author: { select: { name: true, email: true } } },
    orderBy: [{ isPublished: "asc" }, { updatedAt: "desc" }],
  });

export function toAdminArticleCategory(
  category: Awaited<ReturnType<typeof prisma.articleCategory.findMany>>[number]
): AdminArticleCategory {
  return {
    id: category.id,
    code: category.code,
    name: category.name,
    nameEn: category.nameEn,
    order: category.order,
    isSystem: category.isSystem,
  };
}

function toArticleRow(article: ArticleRecord, categoryMap: CategoryMap): AdminArticleRow {
  const cat = categoryMap.get(article.category);
  return {
    id: article.id,
    title: article.title,
    titleEn: article.titleEn,
    slug: article.slug,
    category: article.category,
    categoryName: cat?.name ?? null,
    categoryNameEn: cat?.nameEn ?? null,
    excerpt: article.excerpt,
    thumbnail: article.thumbnail,
    isPublished: article.isPublished,
    isFeatured: article.isFeatured,
    publishedAt: article.publishedAt?.toISOString() ?? null,
    authorName: article.author?.name || article.author?.email || null,
    words: countWords(article.content),
    hasEnglish: Boolean(article.titleEn?.trim() && article.contentEn?.trim()),
    createdAt: article.createdAt.toISOString(),
    updatedAt: article.updatedAt.toISOString(),
  };
}

export function toAdminArticle(article: ArticleRecord, categoryMap: CategoryMap): AdminArticle {
  return {
    ...toArticleRow(article, categoryMap),
    excerptEn: article.excerptEn,
    content: article.content,
    contentEn: article.contentEn,
  };
}

export function toAdminFaq(faq: Awaited<ReturnType<typeof prisma.faq.findMany>>[number]): AdminFaq {
  return {
    id: faq.id,
    question: faq.question,
    questionEn: faq.questionEn,
    answer: faq.answer,
    answerEn: faq.answerEn,
    category: faq.category,
    order: faq.order,
    isActive: faq.isActive,
    updatedAt: faq.updatedAt.toISOString(),
  };
}

export function toAdminFaqTopic(topic: Awaited<ReturnType<typeof prisma.faqTopic.findMany>>[number]): AdminFaqTopic {
  return {
    id: topic.id,
    code: topic.code,
    name: topic.name,
    nameEn: topic.nameEn,
    order: topic.order,
    isSystem: topic.isSystem,
  };
}

/** Màn Nội dung & FAQs: mọi bài viết (nháp lên trước, mới sửa lên trước), chuyên mục bài viết, chủ đề FAQ và mọi câu hỏi */
export async function getCmsBoardQuery(): Promise<CmsBoardData> {
  const [articles, rawCategories, faqs, faqTopics] = await Promise.all([
    findArticles(),
    prisma.articleCategory.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    prisma.faq.findMany({ orderBy: [{ category: "asc" }, { order: "asc" }, { createdAt: "asc" }] }),
    prisma.faqTopic.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
  ]);
  const articleCategories = rawCategories.map(toAdminArticleCategory);
  const categoryMap = new Map(articleCategories.map((item) => [item.code, item]));
  return {
    articles: articles.map((article) => toArticleRow(article, categoryMap)),
    articleCategories,
    faqs: faqs.map(toAdminFaq),
    faqTopics: faqTopics.map(toAdminFaqTopic),
  };
}

/** Màn soạn bài: bài đầy đủ (null khi viết mới) + slug đã dùng + danh sách chuyên mục */
export async function getArticleEditorQuery(articleId: string | null): Promise<ArticleEditorData | null> {
  const [found, slugs, rawCategories] = await Promise.all([
    articleId ? findArticles({ id: articleId }) : Promise.resolve([]),
    prisma.article.findMany({ where: articleId ? { id: { not: articleId } } : {}, select: { slug: true } }),
    prisma.articleCategory.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
  ]);
  const record = found[0];
  if (articleId && !record) return null;
  const articleCategories = rawCategories.map(toAdminArticleCategory);
  const categoryMap = new Map(articleCategories.map((item) => [item.code, item]));
  return {
    article: record ? toAdminArticle(record, categoryMap) : null,
    takenSlugs: slugs.map((item) => item.slug),
    articleCategories,
  };
}

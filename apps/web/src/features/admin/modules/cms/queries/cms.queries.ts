import { LEGAL_DOCUMENT_SLUGS, type LegalDocumentSlug } from "@repo/shared/legal";
import { prisma } from "../../../core/server/db.server";
import {
  type AdminArticle,
  type AdminArticleCategory,
  type AdminArticleComment,
  type AdminArticleCommentReply,
  type AdminArticleRow,
  type AdminFaq,
  type AdminFaqTopic,
  type AdminLegalDocument,
  type ArticleEditorData,
  type CmsBoardData,
} from "../types/cms.types";
import { countWords, needsArticleCommentReply } from "../utils/cmsRules";

type ArticleRecord = Awaited<ReturnType<typeof findArticles>>[number];
type CommentRecord = Awaited<ReturnType<typeof findRootComments>>[number];
type CategoryMap = ReadonlyMap<string, AdminArticleCategory>;

const findArticles = (where: { id?: string } = {}) =>
  prisma.article.findMany({
    where,
    include: { author: { select: { name: true, email: true } } },
    orderBy: [{ isPublished: "asc" }, { updatedAt: "desc" }],
  });

const findRootComments = (where: { articleId?: string } = {}) =>
  prisma.articleComment.findMany({
    where: { parentId: null, deletedAt: null, ...where },
    include: {
      article: { select: { id: true, title: true, titleEn: true, slug: true } },
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      moderatedBy: { select: { name: true, email: true } },
      replies: {
        where: { deletedAt: null },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          replyToUser: { select: { id: true, name: true, email: true } },
          moderatedBy: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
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
    isActive: category.isActive,
  };
}

function toArticleRow(article: ArticleRecord, categoryMap: CategoryMap, unansweredCommentCount = 0): AdminArticleRow {
  const cat = article.category ? categoryMap.get(article.category) : undefined;
  const missingTranslations: AdminArticleRow["missingTranslations"] = [];
  if (!article.titleEn?.trim()) missingTranslations.push("title");
  if (article.excerpt?.trim() && !article.excerptEn?.trim()) missingTranslations.push("excerpt");
  if (!article.contentEn?.trim()) missingTranslations.push("content");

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
    missingTranslations,
    likeCount: article.likeCount,
    dislikeCount: article.dislikeCount,
    ratingSum: article.ratingSum,
    ratingCount: article.ratingCount,
    commentCount: article.commentCount,
    unansweredCommentCount,
    createdAt: article.createdAt.toISOString(),
    updatedAt: article.updatedAt.toISOString(),
  };
}

export function toAdminArticle(article: ArticleRecord, categoryMap: CategoryMap, unansweredCommentCount = 0): AdminArticle {
  return {
    ...toArticleRow(article, categoryMap, unansweredCommentCount),
    excerptEn: article.excerptEn,
    content: article.content,
    contentEn: article.contentEn,
  };
}

export function toAdminArticleComment(comment: CommentRecord): AdminArticleComment {
  const replies: AdminArticleCommentReply[] = comment.replies.map((reply) => ({
    id: reply.id,
    userId: reply.user.id,
    authorName: reply.user.name || reply.user.email || "—",
    authorEmail: reply.user.email,
    authorAvatar: reply.user.avatarUrl,
    isAuthorReply: reply.isAuthorReply,
    replyToUserId: reply.replyToUserId,
    replyToAuthorName: reply.replyToUser ? reply.replyToUser.name || reply.replyToUser.email || null : null,
    replyToCommentId: reply.replyToCommentId,
    content: reply.content,
    status: reply.status,
    likeCount: reply.likeCount,
    dislikeCount: reply.dislikeCount,
    moderationNote: reply.moderationNote,
    moderatedByName: reply.moderatedBy?.name || reply.moderatedBy?.email || null,
    moderatedAt: reply.moderatedAt?.toISOString() ?? null,
    createdAt: reply.createdAt.toISOString(),
    updatedAt: reply.updatedAt.toISOString(),
  }));

  return {
    id: comment.id,
    articleId: comment.article.id,
    articleTitle: comment.article.title,
    articleTitleEn: comment.article.titleEn,
    articleSlug: comment.article.slug,
    userId: comment.user.id,
    authorName: comment.user.name || comment.user.email || "—",
    authorEmail: comment.user.email,
    authorAvatar: comment.user.avatarUrl,
    content: comment.content,
    status: comment.status,
    likeCount: comment.likeCount,
    dislikeCount: comment.dislikeCount,
    moderationNote: comment.moderationNote,
    moderatedByName: comment.moderatedBy?.name || comment.moderatedBy?.email || null,
    moderatedAt: comment.moderatedAt?.toISOString() ?? null,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
    replies,
  };
}

function countUnansweredByArticle(comments: readonly AdminArticleComment[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const comment of comments) {
    if (needsArticleCommentReply(comment)) counts.set(comment.articleId, (counts.get(comment.articleId) ?? 0) + 1);
  }
  return counts;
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
    isFeatured: faq.isFeatured,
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

const toVietnamIsoDay = (date: Date | null | undefined): string =>
  date ? date.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }) : "";

type LegalDocumentRecord = Awaited<ReturnType<typeof findLegalDocuments>>[number];

const findLegalDocuments = () =>
  prisma.legalDocument.findMany({
    include: { updatedBy: { select: { name: true, email: true } } },
  });

export function toAdminLegalDocument(doc: LegalDocumentRecord): AdminLegalDocument {
  return {
    id: doc.id,
    slug: (doc.slug === "privacy" ? "privacy" : "terms") as LegalDocumentSlug,
    title: doc.title,
    titleEn: doc.titleEn,
    subtitle: doc.subtitle,
    subtitleEn: doc.subtitleEn,
    content: doc.content,
    contentEn: doc.contentEn,
    version: doc.version,
    effectiveDate: toVietnamIsoDay(doc.effectiveDate),
    updatedByName: doc.updatedBy?.name || doc.updatedBy?.email || null,
    updatedAt: doc.updatedAt.toISOString(),
    isConfigured: true,
  };
}

function createEmptyLegalDocument(slug: LegalDocumentSlug): AdminLegalDocument {
  return {
    id: null,
    slug,
    title: "",
    titleEn: null,
    subtitle: null,
    subtitleEn: null,
    content: "",
    contentEn: null,
    version: 0,
    effectiveDate: "",
    updatedByName: null,
    updatedAt: null,
    isConfigured: false,
  };
}

/** Màn Nội dung & FAQs: mọi bài viết (nháp lên trước, mới sửa lên trước), chuyên mục bài viết, chủ đề FAQ, câu hỏi, văn bản pháp lý và bình luận */
export async function getCmsBoardQuery(): Promise<CmsBoardData> {
  const [articles, rawCategories, faqs, faqTopics, rawLegalDocuments, rawComments] = await Promise.all([
    findArticles(),
    prisma.articleCategory.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    prisma.faq.findMany({ orderBy: [{ category: "asc" }, { order: "asc" }, { createdAt: "asc" }] }),
    prisma.faqTopic.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    findLegalDocuments(),
    findRootComments(),
  ]);
  const articleCategories = rawCategories.map(toAdminArticleCategory);
  const categoryMap = new Map(articleCategories.map((item) => [item.code, item]));
  const legalBySlug = new Map(rawLegalDocuments.map((doc) => [doc.slug, toAdminLegalDocument(doc)]));
  const legalDocuments = LEGAL_DOCUMENT_SLUGS.map((slug) => legalBySlug.get(slug) ?? createEmptyLegalDocument(slug));
  const comments = rawComments.map(toAdminArticleComment);
  const unansweredByArticle = countUnansweredByArticle(comments);
  return {
    articles: articles.map((article) => toArticleRow(article, categoryMap, unansweredByArticle.get(article.id) ?? 0)),
    articleCategories,
    faqs: faqs.map(toAdminFaq),
    faqTopics: faqTopics.map(toAdminFaqTopic),
    legalDocuments,
    comments,
  };
}

/** Màn soạn bài: bài đầy đủ (null khi viết mới) + slug đã dùng + danh sách chuyên mục + bình luận bài */
export async function getArticleEditorQuery(articleId: string | null): Promise<ArticleEditorData | null> {
  const [found, slugs, rawCategories, rawComments] = await Promise.all([
    articleId ? findArticles({ id: articleId }) : Promise.resolve([]),
    prisma.article.findMany({ where: articleId ? { id: { not: articleId } } : {}, select: { slug: true } }),
    prisma.articleCategory.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    articleId ? findRootComments({ articleId }) : Promise.resolve([]),
  ]);
  const record = found[0];
  if (articleId && !record) return null;
  const articleCategories = rawCategories.map(toAdminArticleCategory);
  const categoryMap = new Map(articleCategories.map((item) => [item.code, item]));
  const comments = rawComments.map(toAdminArticleComment);
  const unansweredByArticle = countUnansweredByArticle(comments);
  return {
    article: record ? toAdminArticle(record, categoryMap, unansweredByArticle.get(record.id) ?? 0) : null,
    takenSlugs: slugs.map((item) => item.slug),
    articleCategories,
    comments,
  };
}

/** Danh sách bài viết và luồng bình luận cho màn quản trị bình luận. */
export async function getArticleCommentsQuery() {
  const [articles, rawComments] = await Promise.all([
    prisma.article.findMany({
      select: { id: true, title: true, titleEn: true, thumbnail: true, likeCount: true, dislikeCount: true,
        author: { select: { name: true, email: true } } },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    }),
    findRootComments(),
  ]);
  const commentsByArticle = new Map<string, AdminArticleComment[]>();
  for (const record of rawComments) {
    const comment = toAdminArticleComment(record);
    const comments = commentsByArticle.get(comment.articleId);
    if (comments) comments.push(comment);
    else commentsByArticle.set(comment.articleId, [comment]);
  }
  return articles.map(({ author, ...article }) => ({
    ...article,
    authorName: author.name || author.email,
    comments: commentsByArticle.get(article.id) ?? [],
  }));
}

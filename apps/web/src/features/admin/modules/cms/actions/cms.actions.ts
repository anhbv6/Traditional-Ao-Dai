"use server";

import { revalidatePath, updateTag } from "next/cache";
import { type z } from "zod";
import { type Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { computeNextSequentialCode } from "../../../core/server/sequenceCode.server";
import { toAdminArticle, toAdminArticleCategory, toAdminFaq, toAdminFaqTopic, toAdminLegalDocument } from "../queries/cms.queries";
import {
  articleCategoryIdSchema,
  articleCategoryVisibilitySchema,
  articleCommentIdSchema,
  articleIdSchema,
  createArticleCategorySchema,
  createArticleSchema,
  createFaqSchema,
  createFaqTopicSchema,
  faqIdSchema,
  faqTopicIdSchema,
  moderateArticleCommentSchema,
  reorderFaqsSchema,
  reorderFaqTopicsSchema,
  replyArticleCommentSchema,
  saveLegalDocumentSchema,
  toggleArticlePublishSchema,
  toggleFaqActiveSchema,
  updateArticleCategorySchema,
  updateArticleSchema,
  updateFaqSchema,
  updateFaqTopicSchema,
} from "../schemas/cms.schemas";
import { ARTICLE_ISSUE_LEVEL, ARTICLE_LIMITS, articleIssues } from "../utils/cmsRules";

const ACCESS = ADMIN_MODULE_ACCESS.cms;
const COMMENT_ACCESS = ADMIN_MODULE_ACCESS.articleComments;

const CMS_FAQS_TAG = "cms-faqs";
const CMS_ARTICLES_TAG = "cms-articles";
const CMS_LEGAL_TAG = "cms-legal";

function revalidateCms(articleId?: string) {
  updateTag(CMS_FAQS_TAG);
  updateTag(CMS_ARTICLES_TAG);
  updateTag(CMS_LEGAL_TAG);
  revalidatePath("/[locale]/admin/cms", "page");
  revalidatePath("/[locale]/admin/reviews/articles", "page");
  revalidatePath("/[locale]/faqs", "page");
  revalidatePath("/[locale]/contact", "page");
  revalidatePath("/[locale]/news", "page");
  revalidatePath("/[locale]/news/[slug]", "page");
  revalidatePath("/[locale]/terms", "page");
  revalidatePath("/[locale]/privacy", "page");
  if (articleId) revalidatePath("/[locale]/admin/cms/articles/[id]", "page");
}

type ArticleValues = z.output<typeof createArticleSchema>;

/** Bài đăng phải đủ tiêu đề, slug, mô tả, ảnh bìa, thân bài đủ dài — kiểm tra bằng đúng `articleIssues` của màn soạn */
const canPublish = (values: ArticleValues) =>
  !articleIssues({ ...values, titleEn: values.titleEn, contentEn: values.contentEn }).some((issue) => ARTICLE_ISSUE_LEVEL[issue] === "block");

const articleData = (values: ArticleValues) => ({
  title: values.title,
  titleEn: values.titleEn || null,
  slug: values.slug,
  category: values.category || null,
  excerpt: values.excerpt || null,
  excerptEn: values.excerptEn || null,
  content: values.content,
  contentEn: values.contentEn || null,
  thumbnail: values.thumbnail,
  isPublished: values.isPublished,
  isFeatured: values.isFeatured,
});

async function canAssignArticleCategory(code: string | null): Promise<boolean> {
  if (!code) return true;
  const category = await prisma.articleCategory.findUnique({ where: { code }, select: { isActive: true } });
  return category?.isActive === true;
}

// ─── Chuyên mục bài viết ─────────────────────────────────────────────────────

/** Server Action: tạo chuyên mục bài viết mới — xếp cuối danh sách chuyên mục */
export async function createArticleCategoryAction(raw: z.input<typeof createArticleCategorySchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(createArticleCategorySchema, raw);
  if (!input.success) return input;
  const values = input.data;

  try {
    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042006)`;
      const [last, existingCodes] = await Promise.all([
        tx.articleCategory.aggregate({ _max: { order: true } }),
        tx.articleCategory.findMany({ where: { code: { startsWith: "ac-" } }, select: { code: true } }),
      ]);
      const code = computeNextSequentialCode(
        existingCodes.map((item) => item.code),
        "ac",
        4
      );
      return tx.articleCategory.create({
        data: {
          code,
          name: values.name,
          nameEn: values.nameEn || null,
          order: (last._max.order ?? -1) + 1,
        },
      });
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "ARTICLE_CATEGORY_CREATED",
      targetType: "ARTICLE_CATEGORY",
      targetId: created.id,
      metadata: { code: created.code, name: created.name },
    });
    revalidateCms();
    return { success: true as const, data: toAdminArticleCategory(created) };
  } catch (error) {
    console.error("Lỗi createArticleCategoryAction:", error);
    return { success: false as const, error: "ARTICLE_CATEGORY_CREATE_FAILED" };
  }
}

// ─── Bài viết ────────────────────────────────────────────────────────────────

/** Server Action: tải đầy đủ bài viết để xem trước trong dialog danh sách */
export async function getArticlePreviewAction(raw: z.input<typeof articleIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(articleIdSchema, raw);
  if (!input.success) return input;

  try {
    const article = await prisma.article.findUnique({
      where: { id: input.data.articleId },
      include: { author: { select: { name: true, email: true } } },
    });
    if (!article) return { success: false as const, error: "ARTICLE_NOT_FOUND" };
    const cat = article.category ? await prisma.articleCategory.findUnique({ where: { code: article.category } }) : null;
    const categoryMap = new Map(cat ? [[cat.code, toAdminArticleCategory(cat)]] : []);
    return { success: true as const, data: toAdminArticle(article, categoryMap) };
  } catch (error) {
    console.error("Lỗi getArticlePreviewAction:", error);
    return { success: false as const, error: "ARTICLE_NOT_FOUND" };
  }
}

/** Server Action: viết bài mới — server tự cấp đường dẫn trung lập `art-0001` */
export async function createArticleAction(raw: z.input<typeof createArticleSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(createArticleSchema, raw);
  if (!input.success) return input;

  try {
    if (!(await canAssignArticleCategory(input.data.category))) return { success: false as const, error: "ARTICLE_CATEGORY_UNAVAILABLE" };
    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042007)`;
      const existingSlugs = await tx.article.findMany({
        where: { slug: { startsWith: "art-" } },
        select: { slug: true },
      });
      const slug = computeNextSequentialCode(
        existingSlugs.map((item) => item.slug),
        "art",
        4
      );
      const nextData = { ...input.data, slug };
      if (nextData.isPublished && !canPublish(nextData)) return { ok: false as const, error: "ARTICLE_PUBLISH_INCOMPLETE" as const };
      const article = await tx.article.create({
        data: {
          ...articleData(nextData),
          publishedAt: nextData.isPublished ? new Date() : null,
          authorId: auth.user.id,
        },
        select: { id: true, slug: true },
      });
      return { ok: true as const, article };
    });
    if (!created.ok) return { success: false as const, error: created.error };
    await recordAudit({ actorId: auth.user.id, action: "ARTICLE_CREATED", targetType: "ARTICLE", targetId: created.article.id, metadata: { published: input.data.isPublished } });
    revalidateCms();
    return { success: true as const, data: created.article };
  } catch (error) {
    console.error("Lỗi createArticleAction:", error);
    return { success: false as const, error: "ARTICLE_CREATE_FAILED" };
  }
}

/** Server Action: lưu bài — đổi slug kiểm tra trùng; đăng thì phải đủ điều kiện */
export async function updateArticleAction(raw: z.input<typeof updateArticleSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateArticleSchema, raw);
  if (!input.success) return input;
  const { articleId, values } = input.data;

  try {
    const current = await prisma.article.findUnique({
      where: { id: articleId },
      select: { slug: true, category: true, isPublished: true, publishedAt: true },
    });
    if (!current) return { success: false as const, error: "ARTICLE_NOT_FOUND" };
    if ((values.category || null) !== current.category && !(await canAssignArticleCategory(values.category))) {
      return { success: false as const, error: "ARTICLE_CATEGORY_UNAVAILABLE" };
    }
    if (values.isPublished && !canPublish({ ...values, slug: current.slug })) return { success: false as const, error: "ARTICLE_PUBLISH_INCOMPLETE" };
    // Đường dẫn trung lập giữ cố định sau khi cấp — đổi tiêu đề VI/EN không làm thay đổi URL
    const updated = await prisma.article.update({
      where: { id: articleId },
      data: {
        ...articleData({ ...values, slug: current.slug }),
        publishedAt: values.isPublished && !current.publishedAt ? new Date() : current.publishedAt,
      },
      select: { id: true, slug: true, isPublished: true, publishedAt: true, updatedAt: true },
    });
    await recordAudit({
      actorId: auth.user.id,
      action: current.isPublished !== values.isPublished ? (values.isPublished ? "ARTICLE_PUBLISHED" : "ARTICLE_UNPUBLISHED") : "ARTICLE_UPDATED",
      targetType: "ARTICLE",
      targetId: articleId,
    });
    revalidateCms(articleId);
    return { success: true as const, data: { ...updated, publishedAt: updated.publishedAt?.toISOString() ?? null, updatedAt: updated.updatedAt.toISOString() } };
  } catch (error) {
    console.error("Lỗi updateArticleAction:", error);
    return { success: false as const, error: "ARTICLE_UPDATE_FAILED" };
  }
}

/** Server Action: đăng / gỡ nhanh từ danh sách — đăng vẫn phải đủ điều kiện */
export async function toggleArticlePublishAction(raw: z.input<typeof toggleArticlePublishSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(toggleArticlePublishSchema, raw);
  if (!input.success) return input;

  try {
    const article = await prisma.article.findUnique({ where: { id: input.data.articleId } });
    if (!article) return { success: false as const, error: "ARTICLE_NOT_FOUND" };
    if (input.data.isPublished) {
      const values = { title: article.title, titleEn: article.titleEn ?? "", slug: article.slug, excerpt: article.excerpt ?? "", content: article.content, contentEn: article.contentEn ?? "", thumbnail: article.thumbnail };
      if (articleIssues(values).some((issue) => ARTICLE_ISSUE_LEVEL[issue] === "block")) return { success: false as const, error: "ARTICLE_PUBLISH_INCOMPLETE" };
    }
    const updated = await prisma.article.update({
      where: { id: article.id },
      data: {
        isPublished: input.data.isPublished,
        publishedAt: input.data.isPublished && !article.publishedAt ? new Date() : article.publishedAt,
      },
      select: { id: true, isPublished: true },
    });
    await recordAudit({ actorId: auth.user.id, action: updated.isPublished ? "ARTICLE_PUBLISHED" : "ARTICLE_UNPUBLISHED", targetType: "ARTICLE", targetId: article.id });
    revalidateCms(article.id);
    return { success: true as const, data: updated };
  } catch (error) {
    console.error("Lỗi toggleArticlePublishAction:", error);
    return { success: false as const, error: "ARTICLE_UPDATE_FAILED" };
  }
}

/** Server Action: nhân bản thành bản nháp mới (slug thêm hậu tố -ban-sao[-n], giữ trong giới hạn độ dài) */
export async function duplicateArticleAction(raw: z.input<typeof articleIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(articleIdSchema, raw);
  if (!input.success) return input;

  try {
    const source = await prisma.article.findUnique({ where: { id: input.data.articleId } });
    if (!source) return { success: false as const, error: "ARTICLE_NOT_FOUND" };

    const titleSuffix = " (bản sao)";
    const rawTitle = source.title.replace(/ \(bản sao\)$/, "");
    const nextTitle = `${rawTitle.slice(0, ARTICLE_LIMITS.title - titleSuffix.length)}${titleSuffix}`;

    // Đường dẫn bài viết nhân bản dùng mã trung lập tuần tự (art-0001...) — không phụ thuộc ngôn ngữ
    const existingSlugs = await prisma.article.findMany({
      where: { slug: { startsWith: "art-" } },
      select: { slug: true },
    });
    const slug = computeNextSequentialCode(
      existingSlugs.map((item) => item.slug),
      "art",
      4
    );

    const created = await prisma.article.create({
      data: {
        title: nextTitle,
        titleEn: source.titleEn,
        slug,
        category: (await canAssignArticleCategory(source.category)) ? source.category : null,
        excerpt: source.excerpt,
        excerptEn: source.excerptEn,
        content: source.content,
        contentEn: source.contentEn,
        thumbnail: source.thumbnail,
        isPublished: false,
        isFeatured: false,
        publishedAt: null,
        authorId: auth.user.id,
      },
      select: { id: true },
    });
    await recordAudit({ actorId: auth.user.id, action: "ARTICLE_CREATED", targetType: "ARTICLE", targetId: created.id, metadata: { duplicatedFrom: source.id } });
    revalidateCms();
    return { success: true as const, data: created };
  } catch (error) {
    console.error("Lỗi duplicateArticleAction:", error);
    return { success: false as const, error: "ARTICLE_CREATE_FAILED" };
  }
}

/** Server Action: xóa bài — chỉ bài nháp (bài đang đăng phải gỡ trước để không làm chết liên kết đã chia sẻ) */
export async function deleteArticleAction(raw: z.input<typeof articleIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(articleIdSchema, raw);
  if (!input.success) return input;

  try {
    const article = await prisma.article.findUnique({ where: { id: input.data.articleId }, select: { id: true, title: true, slug: true, isPublished: true } });
    if (!article) return { success: false as const, error: "ARTICLE_NOT_FOUND" };
    if (article.isPublished) return { success: false as const, error: "ARTICLE_DELETE_PUBLISHED" };
    await prisma.article.delete({ where: { id: article.id } });
    await recordAudit({ actorId: auth.user.id, action: "ARTICLE_DELETED", targetType: "ARTICLE", targetId: article.id, metadata: { title: article.title, slug: article.slug } });
    revalidateCms();
    return { success: true as const, data: { id: article.id } };
  } catch (error) {
    console.error("Lỗi deleteArticleAction:", error);
    return { success: false as const, error: "ARTICLE_DELETE_FAILED" };
  }
}

// ─── Chủ đề FAQ & FAQ ────────────────────────────────────────────────────────

async function topicExists(code: string): Promise<boolean> {
  const found = await prisma.faqTopic.findUnique({ where: { code }, select: { id: true } });
  return Boolean(found);
}

/** Server Action: tạo chủ đề FAQ mới — xếp cuối danh sách chủ đề */
export async function createFaqTopicAction(raw: z.input<typeof createFaqTopicSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(createFaqTopicSchema, raw);
  if (!input.success) return input;
  const values = input.data;

  try {
    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042008)`;
      const [last, existingCodes] = await Promise.all([
        tx.faqTopic.aggregate({ _max: { order: true } }),
        tx.faqTopic.findMany({ where: { code: { startsWith: "ft-" } }, select: { code: true } }),
      ]);
      const code = computeNextSequentialCode(
        existingCodes.map((item) => item.code),
        "ft",
        4
      );
      return tx.faqTopic.create({
        data: {
          code,
          name: values.name,
          nameEn: values.nameEn || null,
          order: (last._max.order ?? -1) + 1,
          isSystem: false,
        },
      });
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "FAQ_TOPIC_CREATED",
      targetType: "FAQ_TOPIC",
      targetId: created.id,
      metadata: { code: created.code, name: created.name },
    });
    revalidateCms();
    return { success: true as const, data: toAdminFaqTopic(created) };
  } catch (error) {
    console.error("Lỗi createFaqTopicAction:", error);
    return { success: false as const, error: "FAQ_TOPIC_CREATE_FAILED" };
  }
}

/** Server Action: thêm câu hỏi — xếp cuối chủ đề */
export async function createFaqAction(raw: z.input<typeof createFaqSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(createFaqSchema, raw);
  if (!input.success) return input;
  const values = input.data;

  try {
    if (!(await topicExists(values.category))) return { success: false as const, error: "FAQ_TOPIC_REQUIRED" };
    const last = await prisma.faq.aggregate({ where: { category: values.category }, _max: { order: true } });
    const created = await prisma.faq.create({
      data: {
        question: values.question,
        questionEn: values.questionEn || null,
        answer: values.answer,
        answerEn: values.answerEn || null,
        category: values.category,
        isActive: values.isActive,
        isFeatured: values.isFeatured,
        order: (last._max.order ?? -1) + 1,
      },
    });
    await recordAudit({ actorId: auth.user.id, action: "FAQ_CREATED", targetType: "FAQ", targetId: created.id });
    revalidateCms();
    return { success: true as const, data: toAdminFaq(created) };
  } catch (error) {
    console.error("Lỗi createFaqAction:", error);
    return { success: false as const, error: "FAQ_CREATE_FAILED" };
  }
}

/** Server Action: sửa câu hỏi — đổi chủ đề thì xuống cuối chủ đề mới */
export async function updateFaqAction(raw: z.input<typeof updateFaqSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateFaqSchema, raw);
  if (!input.success) return input;
  const { faqId, values } = input.data;

  try {
    if (!(await topicExists(values.category))) return { success: false as const, error: "FAQ_TOPIC_REQUIRED" };
    const current = await prisma.faq.findUnique({ where: { id: faqId }, select: { category: true, order: true } });
    if (!current) return { success: false as const, error: "FAQ_NOT_FOUND" };
    const order =
      current.category === values.category
        ? current.order
        : ((await prisma.faq.aggregate({ where: { category: values.category }, _max: { order: true } }))._max.order ?? -1) + 1;
    const updated = await prisma.faq.update({
      where: { id: faqId },
      data: {
        question: values.question,
        questionEn: values.questionEn || null,
        answer: values.answer,
        answerEn: values.answerEn || null,
        category: values.category,
        isActive: values.isActive,
        isFeatured: values.isFeatured,
        order,
      },
    });
    await recordAudit({ actorId: auth.user.id, action: "FAQ_UPDATED", targetType: "FAQ", targetId: faqId });
    revalidateCms();
    return { success: true as const, data: toAdminFaq(updated) };
  } catch (error) {
    console.error("Lỗi updateFaqAction:", error);
    return { success: false as const, error: "FAQ_UPDATE_FAILED" };
  }
}

/** Server Action: hiện / ẩn câu hỏi trên trang FAQs */
export async function toggleFaqActiveAction(raw: z.input<typeof toggleFaqActiveSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(toggleFaqActiveSchema, raw);
  if (!input.success) return input;

  try {
    const existing = await prisma.faq.findUnique({ where: { id: input.data.faqId }, select: { id: true, isActive: true } });
    if (!existing) return { success: false as const, error: "FAQ_NOT_FOUND" };
    const updated = await prisma.faq.update({ where: { id: existing.id }, data: { isActive: input.data.isActive } });
    await recordAudit({
      actorId: auth.user.id,
      action: "FAQ_UPDATED",
      targetType: "FAQ",
      targetId: existing.id,
      metadata: { activeBefore: existing.isActive, activeAfter: updated.isActive },
    });
    revalidateCms();
    return { success: true as const, data: toAdminFaq(updated) };
  } catch (error) {
    console.error("Lỗi toggleFaqActiveAction:", error);
    return { success: false as const, error: "FAQ_UPDATE_FAILED" };
  }
}

/** Server Action: đổi thứ tự câu hỏi trong một chủ đề (ghi lại 0..n theo thứ tự gửi lên) */
export async function reorderFaqsAction(raw: z.input<typeof reorderFaqsSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(reorderFaqsSchema, raw);
  if (!input.success) return input;
  if (new Set(input.data.ids).size !== input.data.ids.length) return { success: false as const, error: "FAQ_REORDER_FAILED" };

  try {
    if (!(await topicExists(input.data.category))) return { success: false as const, error: "FAQ_TOPIC_REQUIRED" };
    const [inTopic, totalInTopic] = await Promise.all([
      prisma.faq.count({ where: { id: { in: input.data.ids }, category: input.data.category } }),
      prisma.faq.count({ where: { category: input.data.category } }),
    ]);
    if (inTopic !== input.data.ids.length || totalInTopic !== input.data.ids.length) {
      return { success: false as const, error: "FAQ_REORDER_FAILED" };
    }
    await prisma.$transaction(input.data.ids.map((id, order) => prisma.faq.update({ where: { id }, data: { order } })));
    await recordAudit({
      actorId: auth.user.id,
      action: "FAQ_REORDERED",
      targetType: "FAQ",
      metadata: { category: input.data.category, count: input.data.ids.length },
    });
    revalidateCms();
    return { success: true as const, data: { ids: input.data.ids } };
  } catch (error) {
    console.error("Lỗi reorderFaqsAction:", error);
    return { success: false as const, error: "FAQ_REORDER_FAILED" };
  }
}

/** Server Action: xóa câu hỏi */
export async function deleteFaqAction(raw: z.input<typeof faqIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(faqIdSchema, raw);
  if (!input.success) return input;

  try {
    const existing = await prisma.faq.findUnique({ where: { id: input.data.faqId }, select: { id: true, question: true } });
    if (!existing) return { success: false as const, error: "FAQ_NOT_FOUND" };
    await prisma.faq.delete({ where: { id: existing.id } });
    await recordAudit({ actorId: auth.user.id, action: "FAQ_DELETED", targetType: "FAQ", targetId: existing.id, metadata: { question: existing.question } });
    revalidateCms();
    return { success: true as const, data: { id: existing.id } };
  } catch (error) {
    console.error("Lỗi deleteFaqAction:", error);
    return { success: false as const, error: "FAQ_DELETE_FAILED" };
  }
}

/** Server Action: cập nhật tên VI / EN của chuyên mục bài viết */
export async function updateArticleCategoryAction(raw: z.input<typeof updateArticleCategorySchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateArticleCategorySchema, raw);
  if (!input.success) return input;

  try {
    const existing = await prisma.articleCategory.findUnique({ where: { id: input.data.categoryId } });
    if (!existing) return { success: false as const, error: "ARTICLE_CATEGORY_NOT_FOUND" };

    const updated = await prisma.articleCategory.update({
      where: { id: existing.id },
      data: { name: input.data.name, nameEn: input.data.nameEn || null },
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "ARTICLE_CATEGORY_UPDATED",
      targetType: "ARTICLE_CATEGORY",
      targetId: updated.id,
      metadata: { code: updated.code, name: updated.name, nameEn: updated.nameEn },
    });
    revalidateCms();
    return { success: true as const, data: toAdminArticleCategory(updated) };
  } catch (error) {
    console.error("Lỗi updateArticleCategoryAction:", error);
    return { success: false as const, error: "ARTICLE_CATEGORY_UPDATE_FAILED" };
  }
}

/** Server Action: đổi trạng thái hiển thị của chuyên mục bài viết. */
export async function setArticleCategoryVisibilityAction(raw: z.input<typeof articleCategoryVisibilitySchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(articleCategoryVisibilitySchema, raw);
  if (!input.success) return input;
  const { categoryId, isActive } = input.data;

  try {
    const changed = await prisma.articleCategory.updateMany({
      where: { id: categoryId, isActive: !isActive },
      data: { isActive },
    });
    const category = await prisma.articleCategory.findUnique({ where: { id: categoryId } });
    if (!category) return { success: false as const, error: "ARTICLE_CATEGORY_NOT_FOUND" };
    if (changed.count > 0) {
      await recordAudit({
        actorId: auth.user.id,
        action: "ARTICLE_CATEGORY_UPDATED",
        targetType: "ARTICLE_CATEGORY",
        targetId: categoryId,
        metadata: { code: category.code, activeBefore: !isActive, activeAfter: isActive },
      });
      revalidateCms();
    }
    return { success: true as const, data: toAdminArticleCategory(category) };
  } catch (error) {
    console.error("Lỗi setArticleCategoryVisibilityAction:", error);
    return { success: false as const, error: "ARTICLE_CATEGORY_UPDATE_FAILED" };
  }
}

/** Server Action: chỉ xóa chuyên mục khi không còn bài viết liên kết. */
export async function deleteArticleCategoryAction(raw: z.input<typeof articleCategoryIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(articleCategoryIdSchema, raw);
  if (!input.success) return input;

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "ArticleCategory" WHERE "id" = ${input.data.categoryId} FOR UPDATE`;
      const existing = await tx.articleCategory.findUnique({ where: { id: input.data.categoryId } });
      if (!existing) return { ok: false as const, error: "ARTICLE_CATEGORY_NOT_FOUND" as const };
      const inUse = await tx.article.count({ where: { category: existing.code } });
      if (inUse > 0) return { ok: false as const, error: "ARTICLE_CATEGORY_IN_USE" as const };

      await tx.articleCategory.delete({ where: { id: existing.id } });
      return { ok: true as const, existing };
    });
    if (!deleted.ok) return { success: false as const, error: deleted.error };
    const { existing } = deleted;
    await recordAudit({
      actorId: auth.user.id,
      action: "ARTICLE_CATEGORY_DELETED",
      targetType: "ARTICLE_CATEGORY",
      targetId: existing.id,
      metadata: { code: existing.code, name: existing.name },
    });
    revalidateCms();
    return { success: true as const, data: { id: existing.id, code: existing.code } };
  } catch (error) {
    console.error("Lỗi deleteArticleCategoryAction:", error);
    return { success: false as const, error: "ARTICLE_CATEGORY_DELETE_FAILED" };
  }
}

/** Server Action: cập nhật tên VI / EN của chủ đề FAQ */
export async function updateFaqTopicAction(raw: z.input<typeof updateFaqTopicSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateFaqTopicSchema, raw);
  if (!input.success) return input;

  try {
    const existing = await prisma.faqTopic.findUnique({ where: { id: input.data.topicId } });
    if (!existing) return { success: false as const, error: "FAQ_TOPIC_NOT_FOUND" };

    const updated = await prisma.faqTopic.update({
      where: { id: existing.id },
      data: { name: input.data.name, nameEn: input.data.nameEn || null },
    });
    await recordAudit({
      actorId: auth.user.id,
      action: "FAQ_TOPIC_UPDATED",
      targetType: "FAQ_TOPIC",
      targetId: updated.id,
      metadata: { code: updated.code, name: updated.name, nameEn: updated.nameEn },
    });
    revalidateCms();
    return { success: true as const, data: toAdminFaqTopic(updated) };
  } catch (error) {
    console.error("Lỗi updateFaqTopicAction:", error);
    return { success: false as const, error: "FAQ_TOPIC_UPDATE_FAILED" };
  }
}

/** Server Action: xóa chủ đề FAQ (chỉ khi chưa có câu hỏi nào sử dụng) */
export async function deleteFaqTopicAction(raw: z.input<typeof faqTopicIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(faqTopicIdSchema, raw);
  if (!input.success) return input;

  try {
    const deleted = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "FaqTopic" WHERE "id" = ${input.data.topicId} FOR UPDATE`;
      const existing = await tx.faqTopic.findUnique({ where: { id: input.data.topicId } });
      if (!existing) return { ok: false as const, error: "FAQ_TOPIC_NOT_FOUND" as const };
      if (existing.isSystem) return { ok: false as const, error: "FAQ_TOPIC_SYSTEM_LOCKED" as const };

      const inUse = await tx.faq.count({ where: { category: existing.code } });
      if (inUse > 0) return { ok: false as const, error: "FAQ_TOPIC_IN_USE" as const };

      await tx.faqTopic.delete({ where: { id: existing.id } });
      return { ok: true as const, existing };
    });
    if (!deleted.ok) return { success: false as const, error: deleted.error };
    const { existing } = deleted;
    await recordAudit({
      actorId: auth.user.id,
      action: "FAQ_TOPIC_DELETED",
      targetType: "FAQ_TOPIC",
      targetId: existing.id,
      metadata: { code: existing.code, name: existing.name },
    });
    revalidateCms();
    return { success: true as const, data: { id: existing.id, code: existing.code } };
  } catch (error) {
    console.error("Lỗi deleteFaqTopicAction:", error);
    return { success: false as const, error: "FAQ_TOPIC_DELETE_FAILED" };
  }
}

/** Server Action: đổi thứ tự hiển thị của các chủ đề FAQ (ghi lại 0..n theo danh sách ID) */
export async function reorderFaqTopicsAction(raw: z.input<typeof reorderFaqTopicsSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(reorderFaqTopicsSchema, raw);
  if (!input.success) return input;
  if (new Set(input.data.ids).size !== input.data.ids.length) {
    return { success: false as const, error: "FAQ_TOPIC_REORDER_FAILED" };
  }

  try {
    const [matched, total] = await Promise.all([
      prisma.faqTopic.count({ where: { id: { in: input.data.ids } } }),
      prisma.faqTopic.count(),
    ]);
    if (matched !== input.data.ids.length || total !== input.data.ids.length) {
      return { success: false as const, error: "FAQ_TOPIC_REORDER_FAILED" };
    }
    await prisma.$transaction(
      input.data.ids.map((id, order) => prisma.faqTopic.update({ where: { id }, data: { order } }))
    );
    await recordAudit({
      actorId: auth.user.id,
      action: "FAQ_TOPIC_REORDERED",
      targetType: "FAQ_TOPIC",
      metadata: { count: input.data.ids.length },
    });
    revalidateCms();
    return { success: true as const, data: { ids: input.data.ids } };
  } catch (error) {
    console.error("Lỗi reorderFaqTopicsAction:", error);
    return { success: false as const, error: "FAQ_TOPIC_REORDER_FAILED" };
  }
}

// ─── Bình luận bài viết ──────────────────────────────────────────────────────

/** Khóa bài viết trước khi thay đổi bình luận để các lần tính lại bộ đếm chạy tuần tự. */
async function lockArticleComments(tx: Prisma.TransactionClient, articleId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Article" WHERE "id" = ${articleId} FOR NO KEY UPDATE`;
}

/** Đồng bộ số bình luận đang hiển thị trên Article (chỉ tính bình luận gốc APPROVED và reply APPROVED của cha APPROVED, chưa xóa mềm) */
async function syncArticleCommentCount(tx: Prisma.TransactionClient, articleId: string) {
  const commentCount = await tx.articleComment.count({
    where: {
      articleId,
      status: "APPROVED",
      deletedAt: null,
      OR: [{ parentId: null }, { parent: { status: "APPROVED", deletedAt: null } }],
    },
  });
  await tx.article.update({ where: { id: articleId }, data: { commentCount } });
  return commentCount;
}

/** Server Action: Admin/Staff trả lời 1 cấp dưới bình luận gốc (có thể @tag người viết bình luận gốc hoặc một phản hồi trong cùng cấp) */
export async function replyArticleCommentAction(raw: z.input<typeof replyArticleCommentSchema>) {
  const auth = await authorizeAdminAction(COMMENT_ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(replyArticleCommentSchema, raw);
  if (!input.success) return input;
  const { commentId, content, replyToCommentId } = input.data;

  try {
    const parent = await prisma.articleComment.findFirst({
      where: { id: commentId, deletedAt: null },
      select: { id: true, articleId: true, parentId: true, userId: true, status: true },
    });
    if (!parent) return { success: false as const, error: "ARTICLE_COMMENT_NOT_FOUND" };
    if (parent.parentId !== null) return { success: false as const, error: "ARTICLE_COMMENT_REPLY_NESTED" };
    if (parent.status === "HIDDEN" || parent.status === "REJECTED") {
      return { success: false as const, error: "ARTICLE_COMMENT_UPDATE_FAILED" };
    }

    // Mặc định @tag người viết bình luận gốc; nếu chọn trả lời một phản hồi cụ thể thì xác minh thuộc cùng nhánh
    let resolvedReplyToUserId: string | null = parent.userId;
    let resolvedReplyToCommentId: string | null = parent.id;
    if (replyToCommentId && replyToCommentId !== parent.id) {
      const targetReply = await prisma.articleComment.findFirst({
        where: { id: replyToCommentId, parentId: parent.id, deletedAt: null },
        select: { id: true, userId: true },
      });
      if (!targetReply) return { success: false as const, error: "ARTICLE_COMMENT_NOT_FOUND" };
      resolvedReplyToUserId = targetReply.userId;
      resolvedReplyToCommentId = targetReply.id;
    }

    const now = new Date();
    const created = await prisma.$transaction(async (tx) => {
      await lockArticleComments(tx, parent.articleId);
      const activeParent = await tx.articleComment.findUnique({
        where: { id: parent.id, deletedAt: null },
        select: { id: true, status: true },
      });
      if (!activeParent || activeParent.status === "HIDDEN" || activeParent.status === "REJECTED") return null;
      // Nếu bình luận gốc đang PENDING và tiệm trực tiếp trả lời → tự duyệt bình luận gốc để khách thấy cả luồng
      if (activeParent.status === "PENDING") {
        await tx.articleComment.update({
          where: { id: activeParent.id },
          data: { status: "APPROVED", moderatedById: auth.user.id, moderatedAt: now, moderationNote: null },
        });
      }
      const reply = await tx.articleComment.create({
        data: {
          articleId: parent.articleId,
          parentId: parent.id,
          replyToUserId: resolvedReplyToUserId,
          replyToCommentId: resolvedReplyToCommentId,
          userId: auth.user.id,
          isAuthorReply: true,
          content,
          status: "APPROVED",
          moderatedById: auth.user.id,
          moderatedAt: now,
        },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          replyToUser: { select: { id: true, name: true, email: true } },
        },
      });
      await syncArticleCommentCount(tx, parent.articleId);
      return reply;
    });
    if (!created) return { success: false as const, error: "ARTICLE_COMMENT_NOT_FOUND" };

    await recordAudit({
      actorId: auth.user.id,
      action: "ARTICLE_COMMENT_REPLIED",
      targetType: "ARTICLE_COMMENT",
      targetId: created.id,
      metadata: {
        articleId: parent.articleId,
        parentId: parent.id,
        replyToCommentId: resolvedReplyToCommentId,
        replyToUserId: resolvedReplyToUserId,
      },
    });
    revalidateCms(parent.articleId);
    return {
      success: true as const,
      data: {
        id: created.id,
        userId: created.user.id,
        authorName: created.user.name || created.user.email || "—",
        authorEmail: created.user.email,
        authorAvatar: created.user.avatarUrl,
        isAuthorReply: created.isAuthorReply,
        replyToUserId: created.replyToUserId,
        replyToAuthorName: created.replyToUser ? created.replyToUser.name || created.replyToUser.email || null : null,
        replyToCommentId: created.replyToCommentId,
        content: created.content,
        status: created.status,
        likeCount: created.likeCount,
        dislikeCount: created.dislikeCount,
        moderationNote: created.moderationNote,
        moderatedByName: auth.user.name || auth.user.email || null,
        moderatedAt: now.toISOString(),
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("Lỗi replyArticleCommentAction:", error);
    return { success: false as const, error: "ARTICLE_COMMENT_REPLY_FAILED" };
  }
}

/** Server Action: kiểm duyệt bình luận / phản hồi (APPROVED / HIDDEN / REJECTED) kèm lý do, đồng bộ bộ đếm bài viết */
export async function moderateArticleCommentAction(raw: z.input<typeof moderateArticleCommentSchema>) {
  const auth = await authorizeAdminAction(COMMENT_ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(moderateArticleCommentSchema, raw);
  if (!input.success) return input;
  const { commentId, status, moderationNote } = input.data;

  try {
    const existing = await prisma.articleComment.findFirst({
      where: { id: commentId, deletedAt: null },
      select: { id: true, articleId: true, status: true },
    });
    if (!existing) return { success: false as const, error: "ARTICLE_COMMENT_NOT_FOUND" };

    await prisma.$transaction(async (tx) => {
      await lockArticleComments(tx, existing.articleId);
      await tx.articleComment.update({
        where: { id: existing.id, deletedAt: null },
        data: {
          status,
          moderatedById: auth.user.id,
          moderatedAt: new Date(),
          moderationNote: status === "APPROVED" ? null : moderationNote,
        },
      });
      await syncArticleCommentCount(tx, existing.articleId);
    });

    const auditAction =
      status === "APPROVED"
        ? "ARTICLE_COMMENT_APPROVED"
        : status === "REJECTED"
          ? "ARTICLE_COMMENT_REJECTED"
          : "ARTICLE_COMMENT_HIDDEN";

    await recordAudit({
      actorId: auth.user.id,
      action: auditAction,
      targetType: "ARTICLE_COMMENT",
      targetId: existing.id,
      metadata: {
        articleId: existing.articleId,
        statusBefore: existing.status,
        statusAfter: status,
        moderationNote,
      },
    });
    revalidateCms(existing.articleId);
    return { success: true as const, data: { id: existing.id, status } };
  } catch (error) {
    console.error("Lỗi moderateArticleCommentAction:", error);
    return { success: false as const, error: "ARTICLE_COMMENT_UPDATE_FAILED" };
  }
}

/** Server Action: xóa mềm bình luận (kèm phản hồi con nếu là bình luận gốc) để giữ lịch sử kiểm toán */
export async function deleteArticleCommentAction(raw: z.input<typeof articleCommentIdSchema>) {
  const auth = await authorizeAdminAction(COMMENT_ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(articleCommentIdSchema, raw);
  if (!input.success) return input;

  try {
    const existing = await prisma.articleComment.findFirst({
      where: { id: input.data.commentId, deletedAt: null },
      select: { id: true, articleId: true, parentId: true },
    });
    if (!existing) return { success: false as const, error: "ARTICLE_COMMENT_NOT_FOUND" };

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await lockArticleComments(tx, existing.articleId);
      await tx.articleComment.update({
        where: { id: existing.id, deletedAt: null },
        data: { deletedAt: now, deletedById: auth.user.id },
      });
      if (existing.parentId === null) {
        await tx.articleComment.updateMany({
          where: { parentId: existing.id, deletedAt: null },
          data: { deletedAt: now, deletedById: auth.user.id },
        });
      }
      await syncArticleCommentCount(tx, existing.articleId);
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "ARTICLE_COMMENT_DELETED",
      targetType: "ARTICLE_COMMENT",
      targetId: existing.id,
      metadata: { articleId: existing.articleId, parentId: existing.parentId },
    });
    revalidateCms(existing.articleId);
    return { success: true as const, data: { id: existing.id } };
  } catch (error) {
    console.error("Lỗi deleteArticleCommentAction:", error);
    return { success: false as const, error: "ARTICLE_COMMENT_DELETE_FAILED" };
  }
}

// ─── Văn bản pháp lý (Điều khoản sử dụng / Chính sách bảo mật) ──────────────

/** Server Action: tạo mới hoặc cập nhật văn bản pháp lý (tự tăng phiên bản và ghi AuditLog) */
export async function saveLegalDocumentAction(raw: z.input<typeof saveLegalDocumentSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(saveLegalDocumentSchema, raw);
  if (!input.success) return input;
  const values = input.data;

  try {
    const effectiveDate = values.effectiveDate ? new Date(`${values.effectiveDate}T00:00:00+07:00`) : null;
    const saved = await prisma.legalDocument.upsert({
      where: { slug: values.slug },
      create: {
        slug: values.slug,
        title: values.title,
        titleEn: values.titleEn || null,
        subtitle: values.subtitle || null,
        subtitleEn: values.subtitleEn || null,
        content: values.content,
        contentEn: values.contentEn || null,
        effectiveDate,
        version: 1,
        updatedById: auth.user.id,
      },
      update: {
        title: values.title,
        titleEn: values.titleEn || null,
        subtitle: values.subtitle || null,
        subtitleEn: values.subtitleEn || null,
        content: values.content,
        contentEn: values.contentEn || null,
        effectiveDate,
        version: { increment: 1 },
        updatedById: auth.user.id,
      },
      include: { updatedBy: { select: { name: true, email: true } } },
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "LEGAL_DOCUMENT_UPDATED",
      targetType: "LEGAL_DOCUMENT",
      targetId: saved.id,
      metadata: {
        slug: saved.slug,
        version: saved.version,
        effectiveDate: values.effectiveDate || null,
      },
    });
    revalidateCms();
    return { success: true as const, data: toAdminLegalDocument(saved) };
  } catch (error) {
    console.error("Lỗi saveLegalDocumentAction:", error);
    return { success: false as const, error: "LEGAL_DOCUMENT_SAVE_FAILED" };
  }
}

import { z } from "zod";
import { LEGAL_DOCUMENT_LIMITS, LEGAL_DOCUMENT_SLUGS } from "@repo/shared/legal";
import {
  ARTICLE_CATEGORY_LIMITS,
  ARTICLE_LIMITS,
  ARTICLE_SLUG_REGEX,
  COMMENT_LIMITS,
  FAQ_LIMITS,
  FAQ_TOPIC_LIMITS,
} from "../utils/cmsRules";

const optionalText = (max: number) => z.string().trim().max(max, "TEXT_TOO_LONG");

const thumbnailSchema = z
  .union([
    z.url({ protocol: /^https?$/, error: "INVALID_URL" }),
    z.string().regex(/^\/(?!\/)[^\s]*$/, "INVALID_URL"),
  ])
  .refine((value) => value.length <= 500, "TEXT_TOO_LONG")
  .nullable();

export const createArticleCategorySchema = z.object({
  name: z.string().trim().min(1, "ARTICLE_CATEGORY_NAME_REQUIRED").max(ARTICLE_CATEGORY_LIMITS.name, "TEXT_TOO_LONG"),
  nameEn: optionalText(ARTICLE_CATEGORY_LIMITS.name),
});

export const updateArticleCategorySchema = z.object({
  categoryId: z.uuid(),
  name: z.string().trim().min(1, "ARTICLE_CATEGORY_NAME_REQUIRED").max(ARTICLE_CATEGORY_LIMITS.name, "TEXT_TOO_LONG"),
  nameEn: optionalText(ARTICLE_CATEGORY_LIMITS.name),
});

export const articleCategoryIdSchema = z.object({ categoryId: z.uuid() });
export const articleCategoryVisibilitySchema = articleCategoryIdSchema.extend({ isActive: z.boolean() });

export const articleFormSchema = z.object({
  title: z.string().trim().min(1, "ARTICLE_TITLE_REQUIRED").max(ARTICLE_LIMITS.title, "TEXT_TOO_LONG"),
  titleEn: optionalText(ARTICLE_LIMITS.title),
  slug: z
    .string()
    .trim()
    .regex(ARTICLE_SLUG_REGEX, "ARTICLE_SLUG_INVALID")
    .max(ARTICLE_LIMITS.slug, "ARTICLE_SLUG_INVALID")
    .or(z.literal("")),
  // Mã chuyên mục — action kiểm tra lại với bảng ArticleCategory
  category: z.string().trim().max(ARTICLE_CATEGORY_LIMITS.code),
  excerpt: optionalText(ARTICLE_LIMITS.excerpt),
  excerptEn: optionalText(ARTICLE_LIMITS.excerpt),
  content: optionalText(ARTICLE_LIMITS.content),
  contentEn: optionalText(ARTICLE_LIMITS.content),
  thumbnail: thumbnailSchema,
  isPublished: z.boolean(),
  isFeatured: z.boolean(),
});

export const createArticleSchema = articleFormSchema;
export const updateArticleSchema = z.object({ articleId: z.uuid(), values: articleFormSchema });
export const articleIdSchema = z.object({ articleId: z.uuid() });
export const toggleArticlePublishSchema = z.object({ articleId: z.uuid(), isPublished: z.boolean() });

export const createFaqTopicSchema = z.object({
  name: z.string().trim().min(1, "FAQ_TOPIC_NAME_REQUIRED").max(FAQ_TOPIC_LIMITS.name, "TEXT_TOO_LONG"),
  nameEn: optionalText(FAQ_TOPIC_LIMITS.name),
});

export const updateFaqTopicSchema = z.object({
  topicId: z.uuid(),
  name: z.string().trim().min(1, "FAQ_TOPIC_NAME_REQUIRED").max(FAQ_TOPIC_LIMITS.name, "TEXT_TOO_LONG"),
  nameEn: optionalText(FAQ_TOPIC_LIMITS.name),
});

export const faqTopicIdSchema = z.object({ topicId: z.uuid() });
/** Thứ tự mới của toàn bộ chủ đề FAQ (id theo thứ tự hiển thị) */
export const reorderFaqTopicsSchema = z.object({ ids: z.array(z.uuid()).min(1).max(100) });

export const faqFormSchema = z.object({
  question: z.string().trim().min(1, "FAQ_QUESTION_REQUIRED").max(FAQ_LIMITS.question, "TEXT_TOO_LONG"),
  questionEn: optionalText(FAQ_LIMITS.question),
  answer: z.string().trim().min(1, "FAQ_ANSWER_REQUIRED").max(FAQ_LIMITS.answer, "TEXT_TOO_LONG"),
  answerEn: optionalText(FAQ_LIMITS.answer),
  // Mã chủ đề — action kiểm tra lại với bảng FaqTopic
  category: z.string().trim().min(1, "FAQ_TOPIC_REQUIRED").max(FAQ_TOPIC_LIMITS.code),
  isActive: z.boolean(),
  isFeatured: z.boolean().default(false),
});

export const createFaqSchema = faqFormSchema;
export const updateFaqSchema = z.object({ faqId: z.uuid(), values: faqFormSchema });
export const faqIdSchema = z.object({ faqId: z.uuid() });
export const toggleFaqActiveSchema = z.object({ faqId: z.uuid(), isActive: z.boolean() });
/** Thứ tự mới của các câu trong MỘT chủ đề (id theo thứ tự hiển thị) */
export const reorderFaqsSchema = z.object({ category: z.string().trim().min(1).max(FAQ_TOPIC_LIMITS.code), ids: z.array(z.uuid()).min(1).max(200) });

export const replyArticleCommentSchema = z.object({
  commentId: z.uuid(),
  content: z.string().trim().min(1, "ARTICLE_COMMENT_REPLY_REQUIRED").max(COMMENT_LIMITS.reply, "TEXT_TOO_LONG"),
  replyToCommentId: z.uuid().optional().nullable(),
});

export const moderateArticleCommentSchema = z.object({
  commentId: z.uuid(),
  status: z.enum(["APPROVED", "HIDDEN", "REJECTED"]),
  moderationNote: z
    .string()
    .trim()
    .max(300, "TEXT_TOO_LONG")
    .optional()
    .nullable()
    .transform((value) => (value ? value : null)),
});

export const articleCommentIdSchema = z.object({ commentId: z.uuid() });

export const saveLegalDocumentSchema = z.object({
  slug: z.enum(LEGAL_DOCUMENT_SLUGS, "LEGAL_DOCUMENT_NOT_FOUND"),
  title: z.string().trim().min(1, "LEGAL_TITLE_REQUIRED").max(LEGAL_DOCUMENT_LIMITS.title, "TEXT_TOO_LONG"),
  titleEn: optionalText(LEGAL_DOCUMENT_LIMITS.title),
  subtitle: optionalText(LEGAL_DOCUMENT_LIMITS.subtitle),
  subtitleEn: optionalText(LEGAL_DOCUMENT_LIMITS.subtitle),
  content: z.string().trim().min(1, "LEGAL_CONTENT_REQUIRED").max(LEGAL_DOCUMENT_LIMITS.content, "TEXT_TOO_LONG"),
  contentEn: optionalText(LEGAL_DOCUMENT_LIMITS.content),
  effectiveDate: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "VALIDATION_ERROR"),
});

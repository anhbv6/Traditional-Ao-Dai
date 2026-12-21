import { parseArticleContent as parseContent } from "@repo/shared/catalog";
/*
 * Luật nội dung dùng chung cho màn soạn (kiểm tra, xem trước) và Server Action (server kiểm tra lại khi lưu / đăng).
 */

import type { AdminArticleComment } from "../types/cms.types";

/** Bình luận đang hiện cần phản hồi cho đến khi có phản hồi công khai của Thiên Canh. */
export function needsArticleCommentReply(comment: AdminArticleComment): boolean {
  return comment.status === "APPROVED" && !comment.replies.some((reply) => reply.isAuthorReply && reply.status === "APPROVED");
}

/** Đếm mỗi luồng gốc một lần khi Thiên Canh chưa phản hồi. */
export function countUnansweredThreads(comments: readonly AdminArticleComment[]): number {
  return comments.filter((comment) => !comment.replies.some((reply) => reply.isAuthorReply)).length;
}

export const FAQ_TOPIC_CODE_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FAQ_TOPIC_LIMITS = { code: 40, name: 80 } as const;

export const ARTICLE_CATEGORY_CODE_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ARTICLE_CATEGORY_LIMITS = { code: 40, name: 80 } as const;

export const ARTICLE_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ARTICLE_LIMITS = {
  title: 120,
  slug: 80,
  excerpt: 300,
  content: 30_000,
  /** Đoạn mô tả Google thường hiện ~150–160 ký tự */
  excerptIdealMin: 80,
  excerptIdealMax: 160,
  /** Thân bài tối thiểu để đăng (~ hai đoạn ngắn) */
  minPublishWords: 120,
} as const;
export const FAQ_LIMITS = { question: 200, answer: 2_000 } as const;
export const COMMENT_LIMITS = { comment: 500, reply: 300 } as const;

const WORDS_PER_MINUTE = 200;

export const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / WORDS_PER_MINUTE));

export { parseArticleContent as parseContent, type ArticleContentBlock as ContentBlock } from "@repo/shared/catalog";

export type ArticleIssue = "TITLE" | "SLUG" | "SLUG_TAKEN" | "EXCERPT" | "THUMBNAIL" | "CONTENT_SHORT" | "NO_HEADING" | "EXCERPT_LENGTH" | "NO_ENGLISH";

/** Mức độ: `block` = không đăng được, `warn` = đăng được nhưng nên sửa */
export const ARTICLE_ISSUE_LEVEL: Record<ArticleIssue, "block" | "warn"> = {
  TITLE: "block",
  SLUG: "block",
  SLUG_TAKEN: "block",
  EXCERPT: "block",
  THUMBNAIL: "block",
  CONTENT_SHORT: "block",
  NO_HEADING: "warn",
  EXCERPT_LENGTH: "warn",
  NO_ENGLISH: "warn",
};

/** Kiểm tra trước khi đăng — server dùng đúng hàm này để chặn đăng bài thiếu */
export function articleIssues(
  values: { title: string; titleEn: string; slug: string; excerpt: string; content: string; contentEn: string; thumbnail: string | null },
  takenSlugs: readonly string[] = []
): ArticleIssue[] {
  const issues: ArticleIssue[] = [];
  const slug = values.slug.trim();
  if (!values.title.trim()) issues.push("TITLE");
  // Đường dẫn trung lập (art-0001) do server tự cấp khi tạo mới; chỉ kiểm tra khi đã có giá trị
  if (slug) {
    if (!ARTICLE_SLUG_REGEX.test(slug)) issues.push("SLUG");
    else if (takenSlugs.includes(slug)) issues.push("SLUG_TAKEN");
  }
  if (!values.excerpt.trim()) issues.push("EXCERPT");
  if (!values.thumbnail) issues.push("THUMBNAIL");
  if (countWords(values.content) < ARTICLE_LIMITS.minPublishWords) issues.push("CONTENT_SHORT");
  if (countWords(values.content) >= ARTICLE_LIMITS.minPublishWords && !parseContent(values.content).some((block) => block.type === "heading"))
    issues.push("NO_HEADING");
  const excerptLength = values.excerpt.trim().length;
  if (excerptLength > 0 && (excerptLength < ARTICLE_LIMITS.excerptIdealMin || excerptLength > ARTICLE_LIMITS.excerptIdealMax)) issues.push("EXCERPT_LENGTH");
  if (!values.titleEn.trim() || !values.contentEn.trim()) issues.push("NO_ENGLISH");
  return issues;
}

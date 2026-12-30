import { type LegalDocumentSlug } from "@repo/shared/legal";

export interface AdminArticleCategory {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  order: number;
  isActive: boolean;
}

/** Một dòng bài viết ở danh sách (ngày giờ dạng ISO để truyền qua Server Component) */
export interface AdminArticleRow {
  id: string;
  title: string;
  titleEn: string | null;
  slug: string;
  /** Mã chuyên mục khớp ArticleCategory.code */
  category: string | null;
  categoryName: string | null;
  categoryNameEn: string | null;
  excerpt: string | null;
  thumbnail: string | null;
  isPublished: boolean;
  isFeatured: boolean;
  publishedAt: string | null;
  authorName: string | null;
  /** Số từ phần tiếng Việt — để ước thời gian đọc mà không gửi cả thân bài ra danh sách */
  words: number;
  missingTranslations: ("title" | "excerpt" | "content")[];
  likeCount: number;
  dislikeCount: number;
  ratingSum: number;
  ratingCount: number;
  commentCount: number;
  unansweredCommentCount: number;
  createdAt: string;
  updatedAt: string;
}

export type AdminArticleCommentStatus = "PENDING" | "APPROVED" | "HIDDEN" | "REJECTED";

/** Phản hồi 1 cấp dưới bình luận bài viết (hỗ trợ @tag trong cùng cấp) */
export interface AdminArticleCommentReply {
  id: string;
  userId: string;
  authorName: string;
  authorEmail: string | null;
  authorAvatar: string | null;
  isAuthorReply: boolean;
  replyToUserId: string | null;
  replyToAuthorName: string | null;
  replyToCommentId: string | null;
  content: string;
  status: AdminArticleCommentStatus;
  likeCount: number;
  dislikeCount: number;
  moderationNote: string | null;
  moderatedByName: string | null;
  moderatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Bình luận gốc trên bài viết kèm danh sách phản hồi 1 cấp */
export interface AdminArticleComment {
  id: string;
  articleId: string;
  articleTitle: string;
  articleTitleEn: string | null;
  articleSlug: string;
  userId: string;
  authorName: string;
  authorEmail: string | null;
  authorAvatar: string | null;
  content: string;
  status: AdminArticleCommentStatus;
  likeCount: number;
  dislikeCount: number;
  moderationNote: string | null;
  moderatedByName: string | null;
  moderatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  replies: AdminArticleCommentReply[];
}

/** Bài viết đầy đủ cho màn soạn và xem trước */
export interface AdminArticle extends AdminArticleRow {
  excerptEn: string | null;
  content: string;
  contentEn: string | null;
}

export interface ArticleEditorData {
  /** null = viết bài mới */
  article: AdminArticle | null;
  /** Slug các bài khác — báo trùng ngay khi gõ (server vẫn kiểm tra lại) */
  takenSlugs: string[];
  articleCategories: AdminArticleCategory[];
  /** Bình luận & phản hồi của bài viết này (rỗng khi viết bài mới) */
  comments: AdminArticleComment[];
}

export interface AdminFaqTopic {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  order: number;
  isSystem: boolean;
}

export interface AdminFaq {
  id: string;
  question: string;
  questionEn: string | null;
  answer: string;
  answerEn: string | null;
  /** Mã chủ đề khớp FaqTopic.code; null = chưa phân loại */
  category: string | null;
  order: number;
  isActive: boolean;
  isFeatured: boolean;
  updatedAt: string;
}

export interface AdminLegalDocument {
  id: string | null;
  slug: LegalDocumentSlug;
  title: string;
  titleEn: string | null;
  subtitle: string | null;
  subtitleEn: string | null;
  content: string;
  contentEn: string | null;
  version: number;
  /** `YYYY-MM-DD` theo giờ Việt Nam để dùng trực tiếp với `AdminDatePicker` */
  effectiveDate: string;
  updatedByName: string | null;
  updatedAt: string | null;
  /** `false` khi chưa có bản ghi trong DB (storefront đang dùng bản dịch tĩnh mặc định) */
  isConfigured: boolean;
}

export interface CmsBoardData {
  articles: AdminArticleRow[];
  articleCategories: AdminArticleCategory[];
  faqs: AdminFaq[];
  faqTopics: AdminFaqTopic[];
  legalDocuments: AdminLegalDocument[];
  comments: AdminArticleComment[];
}

/** Giá trị form bài viết (gửi lên Server Action) */
export interface ArticleFormValues {
  title: string;
  titleEn: string;
  slug: string;
  category: string;
  excerpt: string;
  excerptEn: string;
  content: string;
  contentEn: string;
  thumbnail: string | null;
  isPublished: boolean;
  isFeatured: boolean;
}

export interface FaqFormValues {
  question: string;
  questionEn: string;
  answer: string;
  answerEn: string;
  category: string;
  isActive: boolean;
  isFeatured: boolean;
}

export interface FaqTopicFormValues {
  code: string;
  name: string;
  nameEn: string;
}

export interface LegalDocumentFormValues {
  slug: LegalDocumentSlug;
  title: string;
  titleEn: string;
  subtitle: string;
  subtitleEn: string;
  content: string;
  contentEn: string;
  effectiveDate: string;
}

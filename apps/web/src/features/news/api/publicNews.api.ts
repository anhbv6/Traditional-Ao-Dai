import { type ApiResponse, type Locale } from "@repo/shared";
import { type PublicStoreReview } from "@repo/shared/catalog";
import { apiClient, HttpError } from "@/lib/api-client";
import { type MockArticle } from "../data/mockArticles";

const CMS_ARTICLES_CACHE_TAG = "cms-articles";

export type ArticleVoteValue = "LIKE" | "DISLIKE";
export type ArticleCommentStatus = "PENDING" | "APPROVED" | "HIDDEN" | "REJECTED";
export type ArticleRatingBreakdown = Record<"1" | "2" | "3" | "4" | "5", number>;

export interface PublicArticleStats {
  likeCount: number;
  dislikeCount: number;
  ratingSum: number;
  ratingCount: number;
  ratingBreakdown: ArticleRatingBreakdown;
  commentCount: number;
}

export interface PublicArticleViewer {
  vote: ArticleVoteValue | null;
  rating: number | null;
  commentVotes: Record<string, ArticleVoteValue>;
  myPendingCommentCount: number;
}

export interface PublicArticleReply {
  id: string;
  content: string;
  date: string;
  author: string | null;
  avatar?: string | null;
  isAuthor?: boolean;
  replyToAuthor?: string | null;
  status: ArticleCommentStatus;
  isOwn?: boolean;
  likeCount: number;
  dislikeCount: number;
}

export interface PublicArticleComment {
  id: string;
  content: string;
  date: string;
  author: string | null;
  avatar?: string | null;
  status: ArticleCommentStatus;
  isOwn?: boolean;
  likeCount: number;
  dislikeCount: number;
  replies: PublicArticleReply[];
}

interface ArticleRow {
  id: string;
  slug: string;
  isFeatured?: boolean;
  title: MockArticle["title"];
  description: MockArticle["description"];
  category: MockArticle["category"];
  categoryCode: string;
  date: string;
  imageSrc: string;
  authorName: string;
  readMinutes: number;
}

interface ArticleDetailRow extends ArticleRow {
  content: string;
  stats: PublicArticleStats;
  viewer: PublicArticleViewer;
  comments: PublicArticleComment[];
}

export interface PublicArticleDetailResult {
  article: MockArticle;
  content: string;
  stats: PublicArticleStats;
  viewer: PublicArticleViewer;
  comments: PublicArticleComment[];
}

export const EMPTY_RATING_BREAKDOWN: ArticleRatingBreakdown = {
  "1": 0,
  "2": 0,
  "3": 0,
  "4": 0,
  "5": 0,
};

const EMPTY_STATS: PublicArticleStats = {
  likeCount: 0,
  dislikeCount: 0,
  ratingSum: 0,
  ratingCount: 0,
  ratingBreakdown: EMPTY_RATING_BREAKDOWN,
  commentCount: 0,
};

const EMPTY_VIEWER: PublicArticleViewer = {
  vote: null,
  rating: null,
  commentVotes: {},
  myPendingCommentCount: 0,
};

function displayArticle(article: ArticleRow): MockArticle {
  const date = new Date(article.date);
  const timeZone = "Asia/Ho_Chi_Minh";
  return {
    ...article,
    isFeatured: Boolean(article.isFeatured),
    dateShort: {
      vi: date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", timeZone }),
      en: date.toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone }),
    },
    dateLong: {
      vi: date.toLocaleDateString("vi-VN", { timeZone }),
      en: date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone }),
    },
    readTime: { vi: `${article.readMinutes} phút đọc`, en: `${article.readMinutes} min read` },
  };
}

export async function fetchPublicArticles(locale: Locale): Promise<MockArticle[]> {
  const result = await apiClient.get<ApiResponse<ArticleRow[]>>("/api/cms/articles", {
    params: { locale },
    skipAuth: true,
    next: { revalidate: 30, tags: [CMS_ARTICLES_CACHE_TAG] },
  });
  return result.status === "success" ? (result.data ?? []).map(displayArticle) : [];
}

/** Đọc chi tiết bài viết ở Server Component (SSR, công khai) */
export async function fetchPublicArticle(slug: string, locale: Locale): Promise<PublicArticleDetailResult | null> {
  try {
    const result = await apiClient.get<ApiResponse<ArticleDetailRow>>(
      `/api/cms/articles/${encodeURIComponent(slug)}`,
      { params: { locale }, skipAuth: true, next: { revalidate: 30, tags: [CMS_ARTICLES_CACHE_TAG] } }
    );
    if (result.status !== "success" || !result.data) return null;
    return {
      article: displayArticle(result.data),
      content: result.data.content,
      stats: result.data.stats
        ? { ...EMPTY_STATS, ...result.data.stats, ratingBreakdown: { ...EMPTY_RATING_BREAKDOWN, ...result.data.stats.ratingBreakdown } }
        : EMPTY_STATS,
      viewer: result.data.viewer ? { ...EMPTY_VIEWER, ...result.data.viewer } : EMPTY_VIEWER,
      comments: result.data.comments ?? [],
    };
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

/** Tải lại chi tiết bài viết kèm trạng thái đánh giá / bình luận chờ duyệt của người dùng đang đăng nhập */
export async function fetchPublicArticleEngagement(
  slug: string,
  locale: Locale
): Promise<{ stats: PublicArticleStats; viewer: PublicArticleViewer; comments: PublicArticleComment[] }> {
  const result = await apiClient.get<ApiResponse<ArticleDetailRow>>(
    `/api/cms/articles/${encodeURIComponent(slug)}`,
    { params: { locale } }
  );
  if (result.status !== "success" || !result.data) throw new Error(result.message || "ARTICLE_NOT_FOUND");
  return {
    stats: result.data.stats
      ? { ...EMPTY_STATS, ...result.data.stats, ratingBreakdown: { ...EMPTY_RATING_BREAKDOWN, ...result.data.stats.ratingBreakdown } }
      : EMPTY_STATS,
    viewer: result.data.viewer ? { ...EMPTY_VIEWER, ...result.data.viewer } : EMPTY_VIEWER,
    comments: result.data.comments ?? [],
  };
}

/** Gửi đánh giá Hữu ích / Chưa hữu ích hoặc chấm sao 1–5 */
export async function upsertArticleFeedbackApi(
  slug: string,
  payload: { vote?: ArticleVoteValue | null; rating?: number | null }
): Promise<{
  stats: Omit<PublicArticleStats, "commentCount">;
  viewer: { vote: ArticleVoteValue | null; rating: number | null };
}> {
  const result = await apiClient.put<
    ApiResponse<{
      stats: Omit<PublicArticleStats, "commentCount">;
      viewer: { vote: ArticleVoteValue | null; rating: number | null };
    }>
  >(`/api/cms/articles/${encodeURIComponent(slug)}/feedback`, payload);
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return result.data;
}

/** Gửi bình luận mới hoặc phản hồi 1 cấp (mặc định PENDING chờ duyệt) */
export async function createArticleCommentApi(
  slug: string,
  payload: { content: string; parentId?: string; replyToCommentId?: string }
): Promise<PublicArticleReply & { parentId: string | null }> {
  const result = await apiClient.post<ApiResponse<PublicArticleReply & { parentId: string | null }>>(
    `/api/cms/articles/${encodeURIComponent(slug)}/comments`,
    payload
  );
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return result.data;
}

/** Bình chọn Hữu ích / Chưa hữu ích (hoặc gỡ) cho bình luận */
export async function voteArticleCommentApi(
  slug: string,
  commentId: string,
  vote: ArticleVoteValue | null
): Promise<{ commentId: string; vote: ArticleVoteValue | null; likeCount: number; dislikeCount: number }> {
  const result = await apiClient.put<
    ApiResponse<{ commentId: string; vote: ArticleVoteValue | null; likeCount: number; dislikeCount: number }>
  >(`/api/cms/articles/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}/vote`, { vote });
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return result.data;
}

/** Tự xóa bình luận hoặc phản hồi của chính mình */
export async function deleteArticleCommentApi(slug: string, commentId: string): Promise<{ id: string; commentCount: number }> {
  const result = await apiClient.delete<ApiResponse<{ id: string; commentCount: number }>>(
    `/api/cms/articles/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}`
  );
  if (result.status !== "success" || !result.data) throw new Error(result.message || "DEFAULT_ERROR");
  return result.data;
}

export async function fetchFeaturedStoreReviews(): Promise<PublicStoreReview[]> {
  const result = await apiClient.get<ApiResponse<PublicStoreReview[]>>("/api/cms/store-reviews", {
    skipAuth: true,
    next: { revalidate: 30 },
  });
  return result.status === "success" ? (result.data ?? []) : [];
}

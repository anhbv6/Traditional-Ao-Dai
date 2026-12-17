import { type ApiResponse, type Locale } from "@repo/shared";
import { type PublicStoreReview } from "@repo/shared/catalog";
import { apiClient, HttpError } from "@/lib/api-client";
import { type MockArticle } from "../data/mockArticles";

interface ArticleRow {
  id: string;
  slug: string;
  title: MockArticle["title"];
  description: MockArticle["description"];
  category: MockArticle["category"];
  categoryCode: string;
  date: string;
  imageSrc: string;
  authorName: string;
  readMinutes: number;
}

type PublicComment = { id: string; content: string; date: string; author: string | null };
export type PublicArticleComment = PublicComment & { replies: PublicComment[] };

function displayArticle(article: ArticleRow): MockArticle {
  const date = new Date(article.date);
  const timeZone = "Asia/Ho_Chi_Minh";
  return {
    ...article,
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
    next: { revalidate: 30 },
  });
  return result.status === "success" ? (result.data ?? []).map(displayArticle) : [];
}

export async function fetchPublicArticle(slug: string, locale: Locale) {
  try {
    const result = await apiClient.get<ApiResponse<ArticleRow & { content: string; comments: PublicArticleComment[] }>>(
      `/api/cms/articles/${encodeURIComponent(slug)}`,
      { params: { locale }, skipAuth: true, next: { revalidate: 30 } }
    );
    if (result.status !== "success" || !result.data) return null;
    return { article: displayArticle(result.data), content: result.data.content, comments: result.data.comments ?? [] };
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

export async function fetchFeaturedStoreReviews(): Promise<PublicStoreReview[]> {
  const result = await apiClient.get<ApiResponse<PublicStoreReview[]>>("/api/cms/store-reviews", {
    skipAuth: true,
    next: { revalidate: 30 },
  });
  return result.status === "success" ? (result.data ?? []) : [];
}

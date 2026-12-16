"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { type ApiResponse } from "@repo/shared";
import { apiClient } from "@/lib/api-client";
import { mockArticles, type MockArticle } from "../data/mockArticles";
import { categoryFilterMap } from "../types/news.types";

interface PublicArticleDto {
  id: string;
  slug: string;
  title: { vi: string; en: string };
  description: { vi: string; en: string };
  categoryCode: string;
  category: { vi: string; en: string };
  imageSrc: string;
  date: string;
  readMinutes: number;
  authorName: string;
}

export function useNews() {
  const locale = useLocale() as "vi" | "en";
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const { data: apiArticles } = useQuery({
    queryKey: ["cms", "articles", locale],
    queryFn: async (): Promise<PublicArticleDto[]> => {
      const res = await apiClient.get<ApiResponse<PublicArticleDto[]>>(`/api/cms/articles?locale=${locale}`, {
        skipAuth: true,
      });
      return res.status === "success" ? (res.data ?? []) : [];
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const articles: MockArticle[] = useMemo(() => {
    if (!apiArticles || apiArticles.length === 0) return mockArticles;
    return apiArticles.map((item) => {
      const published = new Date(item.date);
      return {
        id: item.id,
        slug: item.slug,
        title: item.title,
        description: item.description,
        category: item.category,
        imageSrc: item.imageSrc,
        dateShort: {
          vi: published.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }),
          en: published.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        },
        dateLong: {
          vi: published.toLocaleDateString("vi-VN"),
          en: published.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        },
        readTime: {
          vi: `${item.readMinutes} phút đọc`,
          en: `${item.readMinutes} min read`,
        },
      };
    });
  }, [apiArticles]);

  // Filter articles based on selected category
  const filteredArticles = useMemo(() => {
    if (selectedCategory === "all") {
      return articles;
    }
    return articles.filter((article) => {
      const filter = categoryFilterMap[selectedCategory];
      if (!filter) return false;
      return (
        article.category.vi.toLowerCase() === filter.vi.toLowerCase() ||
        article.category.en.toLowerCase() === filter.en.toLowerCase()
      );
    });
  }, [articles, selectedCategory]);

  // Extract slices for sequential layouts
  const heroArticle = filteredArticles[0];
  const latestNewsArticles = useMemo(() => filteredArticles.slice(1, 4), [filteredArticles]);
  const leftLatestArticle = latestNewsArticles[0];
  const rightLatestArticles = useMemo(() => latestNewsArticles.slice(1, 3), [latestNewsArticles]);

  const trendsArticles = useMemo(() => filteredArticles.slice(4, 8), [filteredArticles]);
  const guidesArticles = useMemo(() => filteredArticles.slice(8, 14), [filteredArticles]);

  const handleCategoryChange = (category: string) => {
    setSelectedCategory(category);
    // Scroll smoothly to top of articles after filter change
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return {
    selectedCategory,
    filteredArticles,
    heroArticle,
    latestNewsArticles,
    leftLatestArticle,
    rightLatestArticles,
    trendsArticles,
    guidesArticles,
    handleCategoryChange,
    locale,
  };
}

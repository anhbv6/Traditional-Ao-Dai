"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { fetchPublicArticles } from "../api/publicNews.api";
import { categoryFilterMap } from "../types/news.types";

const EMPTY_ARTICLES: Awaited<ReturnType<typeof fetchPublicArticles>> = [];

export function useNews(initialArticles?: Awaited<ReturnType<typeof fetchPublicArticles>>) {
  const locale = useLocale() as "vi" | "en";
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const { data: articles = EMPTY_ARTICLES } = useQuery({
    queryKey: ["cms", "articles", locale],
    queryFn: () => fetchPublicArticles(locale),
    initialData: initialArticles,
    staleTime: 30_000,
  });

  // Filter articles based on selected category
  const filteredArticles = useMemo(() => {
    if (selectedCategory === "all") {
      return articles;
    }
    return articles.filter((article) => {
      if (article.categoryCode === selectedCategory) return true;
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
    articles,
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

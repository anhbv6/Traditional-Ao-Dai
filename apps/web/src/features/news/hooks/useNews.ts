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

  // Ưu tiên bài được Admin ghim "Bài nổi bật" (`isFeatured`) cho vị trí đầu trang
  const heroArticle = useMemo(
    () => filteredArticles.find((article) => article.isFeatured) ?? filteredArticles[0],
    [filteredArticles]
  );

  const restArticles = useMemo(
    () => (heroArticle ? filteredArticles.filter((article) => article.id !== heroArticle.id) : []),
    [filteredArticles, heroArticle]
  );

  const latestNewsArticles = useMemo(() => restArticles.slice(0, 3), [restArticles]);
  const leftLatestArticle = latestNewsArticles[0];
  const rightLatestArticles = useMemo(() => latestNewsArticles.slice(1, 3), [latestNewsArticles]);

  const trendsArticles = useMemo(() => restArticles.slice(3, 7), [restArticles]);
  const guidesArticles = useMemo(() => restArticles.slice(7), [restArticles]);

  const handleCategoryChange = (category: string) => {
    setSelectedCategory(category);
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

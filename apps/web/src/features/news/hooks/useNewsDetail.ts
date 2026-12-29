"use client";

import { useLocale } from "next-intl";
import { type MockArticle } from "../types/news.types";

/** Thông tin hiển thị của bài viết theo ngôn ngữ hiện tại. */
export function useNewsDetail(article: MockArticle) {
  const loc: "vi" | "en" = useLocale() === "en" ? "en" : "vi";

  return {
    loc,
    authorName: article.authorName?.trim() || "Thiên Canh",
    fullDate: article.dateLong[loc],
  };
}

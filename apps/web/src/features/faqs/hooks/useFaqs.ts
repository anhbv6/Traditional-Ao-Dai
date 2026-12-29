"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { normalizeSearchText, tokenizeQuery } from "@/features/products";
import type { CategoryId, FaqItem, FaqTopicId, PublicFaqsData } from "../types/faqs.types";

export interface FaqGroup {
  id: FaqTopicId;
  label: string;
  items: FaqItem[];
}

/** Đồng bộ `?topic=<code>` trên thanh địa chỉ mà không làm tải lại hay giật cuộn trang */
function syncTopicQueryParam(topic: CategoryId) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (topic !== "all") url.searchParams.set("topic", topic);
  else url.searchParams.delete("topic");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * Lọc và tìm kiếm danh sách câu hỏi thường gặp đã tải từ Server Component (`GET /api/cms/faqs`).
 * Hỗ trợ chọn sẵn chủ đề qua `?topic=<code>` và đồng bộ lại URL khi chuyển chủ đề.
 */
export function useFaqs(data: PublicFaqsData | null, initialTopic?: string) {
  const t = useTranslations("FaqsPage");
  const topicDefs = useMemo(
    () => (data?.topics ?? []).map((topic) => ({ id: topic.code as FaqTopicId, label: topic.label })),
    [data]
  );

  const resolvedInitialCategory = useMemo<CategoryId>(() => {
    if (!initialTopic) return "all";
    const needle = initialTopic.trim().toLowerCase();
    const matched = topicDefs.find((topic) => topic.id.toLowerCase() === needle);
    return matched ? matched.id : "all";
  }, [initialTopic, topicDefs]);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryId>(resolvedInitialCategory);
  const [openId, setOpenId] = useState<string | null>(null);

  const faqItems = useMemo(() => data?.items ?? [], [data]);

  // Tìm không phân biệt dấu / hoa thường; câu hỏi phải chứa đủ mọi từ khoá (ở câu hỏi hoặc câu trả lời)
  const searchMatches = useMemo(() => {
    const tokens = tokenizeQuery(searchQuery);
    if (tokens.length === 0) return faqItems;
    return faqItems.filter((item) => {
      const haystack = normalizeSearchText(`${item.question} ${item.answer}`);
      return tokens.every((token) => haystack.includes(token));
    });
  }, [faqItems, searchQuery]);

  /** Số câu hỏi khớp từ khoá theo từng chủ đề — hiện cạnh tên chủ đề */
  const categories = useMemo(() => {
    const countOf = (id: CategoryId) =>
      id === "all" ? searchMatches.length : searchMatches.filter((item) => item.category === id).length;
    return [
      { id: "all" as CategoryId, label: t("categories.all"), count: countOf("all") },
      ...topicDefs.map((topic) => ({ id: topic.id as CategoryId, label: topic.label, count: countOf(topic.id) })),
    ];
  }, [searchMatches, topicDefs, t]);

  /** Kết quả gom theo chủ đề (giữ thứ tự chủ đề) — bỏ nhóm rỗng */
  const groups: FaqGroup[] = useMemo(
    () =>
      topicDefs
        .filter((topic) => activeCategory === "all" || activeCategory === topic.id)
        .map((topic) => ({
          id: topic.id,
          label: topic.label,
          items: searchMatches.filter((item) => item.category === topic.id),
        }))
        .filter((group) => group.items.length > 0),
    [activeCategory, searchMatches, topicDefs]
  );

  const resultCount = groups.reduce((sum, group) => sum + group.items.length, 0);

  const selectCategory = (id: CategoryId) => {
    setActiveCategory(id);
    setOpenId(null);
    syncTopicQueryParam(id);
  };

  const resetFilters = () => {
    setSearchQuery("");
    selectCategory("all");
  };

  const toggleOpen = (id: string) => setOpenId((prev) => (prev === id ? null : id));

  return {
    t,
    searchQuery,
    setSearchQuery,
    activeCategory,
    selectCategory,
    resetFilters,
    openId,
    toggleOpen,
    categories,
    groups,
    resultCount,
    totalCount: faqItems.length,
  };
}

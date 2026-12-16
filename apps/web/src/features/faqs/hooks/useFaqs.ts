"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { type ApiResponse } from "@repo/shared";
import { apiClient } from "@/lib/api-client";
import { normalizeSearchText, tokenizeQuery } from "@/features/products";
import { FAQ_ENTRIES, FAQ_TOPICS, type CategoryId, type FaqItem, type FaqTopicId } from "../types/faqs.types";

interface PublicFaqsResponse {
  topics: { code: string; label: string }[];
  items: FaqItem[];
}

export interface FaqGroup {
  id: FaqTopicId;
  label: string;
  items: FaqItem[];
}

export function useFaqs() {
  const t = useTranslations("FaqsPage");
  const locale = useLocale();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryId>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: apiData } = useQuery({
    queryKey: ["cms", "faqs", locale],
    queryFn: async (): Promise<PublicFaqsResponse | null> => {
      const res = await apiClient.get<ApiResponse<PublicFaqsResponse>>(`/api/cms/faqs?locale=${locale}`, {
        skipAuth: true,
      });
      return res.status === "success" ? (res.data ?? null) : null;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const fallbackItems: FaqItem[] = useMemo(
    () =>
      FAQ_ENTRIES.map(({ id, category }) => ({
        id,
        category,
        question: t(`questions.${id}.question`),
        answer: t(`questions.${id}.answer`),
      })),
    [t]
  );

  const hasApiFaqs = Boolean(apiData && apiData.items.length > 0);
  const faqItems: FaqItem[] = hasApiFaqs ? apiData!.items : fallbackItems;

  const topicDefs = useMemo(() => {
    if (hasApiFaqs && apiData!.topics.length > 0) {
      return apiData!.topics.map((topic) => ({ id: topic.code as FaqTopicId, label: topic.label }));
    }
    return FAQ_TOPICS.map((id) => ({ id: id as FaqTopicId, label: t(`categories.${id}`) }));
  }, [apiData, hasApiFaqs, t]);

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
  };
}

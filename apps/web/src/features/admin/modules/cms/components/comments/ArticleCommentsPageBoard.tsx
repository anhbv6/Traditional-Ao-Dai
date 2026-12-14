"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { MessageSquareText } from "lucide-react";
import { useTranslations } from "next-intl";
import { AdminFilterSelect, AdminListPanel } from "@/features/admin/core/ui";
import { type getArticleCommentsQuery } from "../../queries/cms.queries";
import { countUnansweredThreads } from "../../utils/cmsRules";
import { CommentsBoard } from "./CommentsBoard";

type CommentFilter = "ALL" | "PENDING" | "UNANSWERED" | "APPROVED" | "HIDDEN" | "REJECTED";

const DEFAULT_PAGE_SIZE = 10;

/** Màn quản lý tập trung bình luận bài viết trong nhóm Bình luận & đánh giá */
export function ArticleCommentsPageBoard({ articles }: { articles: Awaited<ReturnType<typeof getArticleCommentsQuery>> }) {
  const t = useTranslations("AdminPage.cms");
  const tPage = useTranslations("AdminPage.pages.articleComments");
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<CommentFilter>("ALL");
  const [search, setSearch] = useState(() => searchParams.get("search") ?? "");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const keyword = search.trim().toLowerCase();
  const filtered = articles.filter((article) => {
    const matchesFilter = filter === "ALL" || article.comments.some((comment) => {
      if (filter === "UNANSWERED") return countUnansweredThreads([comment]) > 0;
      return comment.status === filter || comment.replies.some((reply) => reply.status === filter);
    });
    if (!matchesFilter) return false;

    return !keyword || [
      article.title,
      article.titleEn,
      article.authorName,
      ...article.comments.flatMap((comment) => [
        comment.authorName,
        comment.content,
        ...comment.replies.flatMap((reply) => [reply.authorName, reply.content]),
      ]),
    ].join(" ").toLowerCase().includes(keyword);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);

  return (
    <div className="space-y-5">
      <AdminListPanel
        icon={MessageSquareText}
        title={tPage("title")}
        description={tPage("description")}
        toolbarPlacement="inline"
        filters={
          <AdminFilterSelect<CommentFilter>
            label={t("filter.status")}
            value={filter}
            onChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
            options={(["ALL", "PENDING", "UNANSWERED", "APPROVED", "HIDDEN", "REJECTED"] as const).map((value) => ({
              value,
              label: t(`comments.filter.${value}`),
            }))}
          />
        }
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: t("comments.articleSearch"),
        }}
      />

      <CommentsBoard
        rows={filtered}
        articles={articles}
        emptyText={articles.length === 0 ? t("comments.noArticles") : t("comments.noMatchingArticles")}
        pagination={{
          page: safePage,
          pageSize,
          onPageChange: setPage,
          pageSizeOptions: [10, 20, 50],
          onPageSizeChange: (next) => {
            setPageSize(next);
            setPage(1);
          },
        }}
      />
    </div>
  );
}

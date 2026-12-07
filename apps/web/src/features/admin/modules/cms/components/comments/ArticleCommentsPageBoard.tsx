"use client";

import { useState } from "react";
import { MessageSquareText } from "lucide-react";
import { useTranslations } from "next-intl";
import { AdminFilterSelect, AdminListPanel } from "@/features/admin/core/ui";
import { type AdminArticleComment } from "../../types/cms.types";
import { needsArticleCommentReply } from "../../utils/cmsRules";
import { CommentsBoard } from "./CommentsBoard";

type CommentFilter = "ALL" | "UNANSWERED" | "APPROVED" | "HIDDEN";

const DEFAULT_PAGE_SIZE = 10;

/** Màn quản lý tập trung bình luận bài viết trong nhóm Bình luận & đánh giá */
export function ArticleCommentsPageBoard({ comments }: { comments: AdminArticleComment[] }) {
  const t = useTranslations("AdminPage.cms");
  const tPage = useTranslations("AdminPage.pages.articleComments");
  const [filter, setFilter] = useState<CommentFilter>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const keyword = search.trim().toLowerCase();
  const filtered = comments.filter((comment) => {
    if (filter === "UNANSWERED" && !needsArticleCommentReply(comment)) return false;
    if ((filter === "APPROVED" || filter === "HIDDEN") && comment.status !== filter) return false;
    if (!keyword) return true;
    const haystack = [
      comment.authorName,
      comment.authorEmail ?? "",
      comment.content,
      comment.articleTitle,
      comment.articleTitleEn ?? "",
      ...comment.replies.map((reply) => `${reply.authorName} ${reply.content}`),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(keyword);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);

  return (
    <div className="space-y-6">
      <AdminListPanel
        icon={MessageSquareText}
        title={tPage("title")}
        description={tPage("description")}
        filters={
          <AdminFilterSelect<CommentFilter>
            label={t("filter.status")}
            value={filter}
            onChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
            options={(["ALL", "UNANSWERED", "APPROVED", "HIDDEN"] as const).map((value) => ({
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
          placeholder: t("comments.search"),
        }}
      />

      <CommentsBoard
        rows={filtered}
        emptyText={comments.length === 0 ? t("comments.empty") : t("comments.noMatch")}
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

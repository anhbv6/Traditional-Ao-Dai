"use client";

import { useState } from "react";
import { FileText, ThumbsDown, ThumbsUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { AdminRightRailSlot } from "@/features/admin/core/layout";
import { AdminDataTable, AdminFeedbackTimeline, type AdminTableColumn, type AdminTablePagination } from "@/features/admin/core/ui";
import { type getArticleCommentsQuery } from "../../queries/cms.queries";
import { countUnansweredThreads } from "../../utils/cmsRules";
import { CommentThreadDialog } from "../dialog/CommentThreadDialog";

type Article = Awaited<ReturnType<typeof getArticleCommentsQuery>>[number];

/** Bảng bài viết để mở luồng bình luận theo bài. */
export function CommentsBoard({
  rows,
  articles,
  emptyText,
  pagination,
}: {
  rows: Article[];
  articles: Article[];
  emptyText: string;
  pagination: AdminTablePagination;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const router = useRouter();
  const [targetId, setTargetId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = articles.find((article) => article.id === viewingId);

  const title = (row: Article) => (locale === "en" && row.titleEn?.trim()) || row.title;
  const articleCell = (row: Article) => {
    const unanswered = countUnansweredThreads(row.comments);
    return (
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-10 w-14 shrink-0 place-items-center overflow-hidden rounded-md bg-[#F4F4F5] text-[#71717A]">
          {row.thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element -- Ảnh bìa lấy từ dữ liệu bài viết
            <img src={row.thumbnail} alt="" loading="lazy" className="size-full object-cover" />
          ) : <FileText size={16} aria-hidden />}
        </div>
        <div className="min-w-0 space-y-1">
          <button
            type="button"
            className="block max-w-full cursor-pointer truncate rounded-sm text-left font-medium hover:underline focus-visible:outline-2"
            onClick={() => setViewingId(row.id)}
          >
            {title(row)}
          </button>
          <p className="text-xs text-[#71717A]">
            {row.authorName}
            {row.authorName && <span aria-hidden> · </span>}
            <span className={unanswered > 0 ? "font-medium text-amber-700" : undefined}>
              {t("comments.needsReplyCount", { count: unanswered })}
            </span>
          </p>
        </div>
      </div>
    );
  };
  const total = (row: Article) => row.comments.reduce((count, comment) => count + 1 + comment.replies.length, 0);
  const engagementCell = (row: Article) => (
    <div className="flex gap-3 whitespace-nowrap text-xs tabular-nums text-[#52525B]">
      <span className="inline-flex items-center gap-1"><ThumbsUp size={13} aria-hidden />{row.likeCount}</span>
      <span className="inline-flex items-center gap-1"><ThumbsDown size={13} aria-hidden />{row.dislikeCount}</span>
    </div>
  );
  const columns: AdminTableColumn<Article>[] = [
    { key: "article", header: t("articles.column.title"), cell: articleCell },
    {
      key: "total",
      header: <div className="text-center">{t("comments.totalComments")}</div>,
      className: "w-32 tabular-nums",
      cell: (row) => <div className="text-center">{total(row)}</div>,
    },
    { key: "engagement", header: t("comments.column.engagement"), className: "w-32", cell: engagementCell },
  ];

  const timelineEntries = articles.flatMap((article) =>
    article.comments.flatMap((comment) => [comment, ...comment.replies].map((item) => ({
      id: item.id,
      createdAt: item.createdAt,
      author: item.authorName,
      content: item.content,
      isReply: item.id !== comment.id,
      onOpen: () => {
        setTargetId(item.id);
        setViewingId(article.id);
      },
    })))
  );

  return (
    <>
      <div className="space-y-5">
        <AdminDataTable
          rows={rows}
          columns={columns}
          getRowId={(row) => row.id}
          minWidth={500}
          empty={emptyText}
          pagination={pagination}
          mobileRow={(row) => (
            <div className="space-y-2">
              {articleCell(row)}
              <div className="flex flex-wrap justify-between gap-2"><span>{t("comments.totalComments")} {total(row)}</span>{engagementCell(row)}</div>
            </div>
          )}
        />
        <AdminRightRailSlot>
          <div className="w-full">
            <AdminFeedbackTimeline entries={timelineEntries} />
          </div>
        </AdminRightRailSlot>
      </div>
      {viewing && (
        <CommentThreadDialog
          articleId={viewing.id}
          comments={viewing.comments}
          targetId={targetId}
          onClose={() => {
            setTargetId(null);
            setViewingId(null);
          }}
          onSuccess={() => router.refresh()}
        />
      )}
    </>
  );
}

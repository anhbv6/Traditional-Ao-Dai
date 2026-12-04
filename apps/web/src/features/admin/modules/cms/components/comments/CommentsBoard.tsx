"use client";

import { useState } from "react";
import { ExternalLink, Eye, EyeOff, MessageSquareReply, MoreHorizontal, ThumbsUp, Trash2 } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { Link, useRouter } from "@/i18n/routing";
import {
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDataTable,
  AdminStatusText,
  type AdminTableColumn,
  type AdminTablePagination,
} from "@/features/admin/core/ui";
import { useModerateComment } from "../../hooks/useModerateComment";
import { type AdminArticleComment } from "../../types/cms.types";
import { DeleteCommentDialog, type DeleteCommentTarget } from "../dialog/DeleteCommentDialog";
import { ReplyCommentDialog } from "../dialog/ReplyCommentDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** Bảng quản lý tập trung toàn bộ bình luận bài viết trên CmsBoard */
export function CommentsBoard({
  rows,
  emptyText,
  pagination,
}: {
  rows: AdminArticleComment[];
  emptyText: string;
  pagination?: AdminTablePagination;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const format = useFormatter();
  const router = useRouter();
  const [replying, setReplying] = useState<AdminArticleComment | null>(null);
  const [deleting, setDeleting] = useState<DeleteCommentTarget | null>(null);

  const moderate = useModerateComment(() => router.refresh());

  const menu = (row: AdminArticleComment): AppMenuEntry[] => [
    {
      key: "reply",
      label: t("comments.menu.reply"),
      icon: MessageSquareReply,
      onSelect: () => setReplying(row),
    },
    {
      key: "toggle",
      label: row.status === "APPROVED" ? t("comments.menu.hide") : t("comments.menu.show"),
      icon: row.status === "APPROVED" ? EyeOff : Eye,
      disabled: moderate.isPending,
      onSelect: () => moderate.mutate({ commentId: row.id, status: row.status === "APPROVED" ? "HIDDEN" : "APPROVED" }),
    },
    {
      key: "article",
      label: t("comments.menu.openArticle"),
      icon: ExternalLink,
      href: `/admin/cms/articles/${row.articleId}`,
    },
    { type: "separator", key: "sep" },
    {
      key: "delete",
      label: t("comments.menu.delete"),
      icon: Trash2,
      tone: "danger",
      onSelect: () =>
        setDeleting({
          id: row.id,
          authorName: row.authorName,
          isRoot: true,
          replyCount: row.replies.length,
        }),
    },
  ];

  const commentCell = (row: AdminArticleComment) => {
    const authorReplies = row.replies.filter((reply) => reply.isAuthorReply && reply.status === "APPROVED");
    const articleTitle = (locale === "en" && row.articleTitleEn?.trim()) || row.articleTitle;

    return (
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          <span className="max-w-full truncate font-medium text-[#09090B]">{row.authorName}</span>
          {row.authorEmail && <span className="max-w-full truncate text-xs text-[#71717A]">{row.authorEmail}</span>}
        </div>
        <p className="line-clamp-2 break-words text-sm text-[#3F3F46]">{row.content}</p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-2xs text-[#71717A]">
          <Link
            href={`/admin/cms/articles/${row.articleId}`}
            className="min-w-0 max-w-full truncate font-medium text-[#3F3F46] hover:underline"
          >
            {articleTitle}
          </Link>
          <span aria-hidden className="text-[#D4D4D8]">·</span>
          {authorReplies.length > 0 ? (
            <span className="text-emerald-700">{t("comments.repliedCount", { count: authorReplies.length })}</span>
          ) : (
            <span className="text-amber-700">{t("comments.unanswered")}</span>
          )}
        </div>
      </div>
    );
  };

  const stateCell = (row: AdminArticleComment) => (
    <div className="whitespace-nowrap">
      <AdminStatusText tone={row.status === "APPROVED" ? "success" : "neutral"}>
        {t(`comments.status.${row.status}`)}
      </AdminStatusText>
      <p className="mt-0.5 text-xs text-[#71717A]">
        {format.dateTime(new Date(row.createdAt), {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          timeZone: SHOP_TIME_ZONE,
        })}
      </p>
    </div>
  );

  const engagementCell = (row: AdminArticleComment) => (
    <div className="whitespace-nowrap text-xs text-[#52525B]">
      <span className="inline-flex items-center gap-1 tabular-nums">
        <ThumbsUp size={13} className="text-[#71717A]" aria-hidden />
        {row.likeCount}
      </span>
      <p className="mt-0.5 text-[#71717A]">{t("comments.replySummary", { count: row.replies.length })}</p>
    </div>
  );

  const columns: AdminTableColumn<AdminArticleComment>[] = [
    { key: "comment", header: t("comments.column.comment"), cell: commentCell },
    { key: "state", header: t("comments.column.state"), className: "w-36", cell: stateCell },
    { key: "engagement", header: t("comments.column.engagement"), className: "hidden w-32 @2xl:table-cell", cell: engagementCell },
  ];

  return (
    <>
      <AdminDataTable
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        minWidth={560}
        actionsLabel={t("actions")}
        empty={emptyText}
        pagination={pagination}
        rowActions={(row) => (
          <AppMenu
            tone="admin"
            width={220}
            align="end"
            items={menu(row)}
            trigger={
              <button type="button" aria-label={t("comments.menu.label", { author: row.authorName })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
                <MoreHorizontal size={18} />
              </button>
            }
          />
        )}
        mobileRow={(row) => (
          <div className="space-y-2.5">
            {commentCell(row)}
            <div className="flex items-start justify-between gap-3 text-sm">
              {stateCell(row)}
              <div className="text-right">{engagementCell(row)}</div>
            </div>
          </div>
        )}
      />

      <ReplyCommentDialog
        comment={replying}
        onOpenChange={(open) => !open && setReplying(null)}
        onSuccess={() => router.refresh()}
      />

      <DeleteCommentDialog
        target={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}

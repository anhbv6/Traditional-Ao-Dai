"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight, Eye, EyeOff, MessageSquareReply, MoreHorizontal, Star, ThumbsUp, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminDialog,
  AdminStatusText,
} from "@/features/admin/core/ui";
import { useModerateComment } from "../../hooks/useModerateComment";
import { type AdminArticleComment, type AdminArticleRow } from "../../types/cms.types";
import { needsArticleCommentReply } from "../../utils/cmsRules";
import { DeleteCommentDialog, type DeleteCommentTarget } from "../dialog/DeleteCommentDialog";
import { ReplyCommentDialog } from "../dialog/ReplyCommentDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

type ArticleFeedback = Pick<AdminArticleRow, "likeCount" | "dislikeCount" | "ratingSum" | "ratingCount" | "commentCount">;
type ModeratableComment = Pick<AdminArticleComment, "id" | "authorName" | "status">;

interface CommentEntryProps {
  authorName: string;
  authorEmail: string | null;
  status: "APPROVED" | "HIDDEN";
  statusLabel: string;
  authorBadge?: string;
  content: string;
  createdAt: string;
  formattedDate: string;
  likeCount: number;
  likesLabel?: string;
  unansweredLabel?: string;
  menu: ReactNode;
}

/** Khối hiển thị thống nhất cho cả bình luận gốc và phản hồi */
function CommentEntry({
  authorName,
  authorEmail,
  status,
  statusLabel,
  authorBadge,
  content,
  createdAt,
  formattedDate,
  likeCount,
  likesLabel,
  unansweredLabel,
  menu,
}: CommentEntryProps) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="wrap-anywhere text-sm font-semibold text-[#09090B]">{authorName}</span>
            {authorBadge && (
              <span className="rounded-md bg-[#F4F4F5] px-1.5 py-0.5 text-2xs font-medium text-[#52525B]">
                {authorBadge}
              </span>
            )}
            <AdminStatusText tone={status === "APPROVED" ? "success" : "neutral"}>{statusLabel}</AdminStatusText>
          </div>
          {authorEmail && authorEmail !== authorName && (
            <p className="mt-0.5 wrap-anywhere text-xs text-[#71717A]">{authorEmail}</p>
          )}
        </div>
        {menu}
      </div>

      <p className="mt-2.5 whitespace-pre-line wrap-anywhere text-sm leading-relaxed text-[#27272A]">{content}</p>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#71717A]">
        <time dateTime={createdAt} className="tabular-nums">
          {formattedDate}
        </time>
        {likeCount > 0 && likesLabel && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <ThumbsUp size={12} aria-hidden /> {likesLabel}
          </span>
        )}
        {unansweredLabel && <span className="font-medium text-amber-600">{unansweredLabel}</span>}
      </div>
    </div>
  );
}

function ArticleFeedbackSummary({ likeCount, dislikeCount, ratingSum, ratingCount, commentCount }: ArticleFeedback) {
  const t = useTranslations("AdminPage.cms.comments.stats");
  const format = useFormatter();
  const average = ratingCount > 0 ? format.number(ratingSum / ratingCount, { maximumFractionDigits: 1 }) : null;

  return (
    <dl className="grid divide-y divide-[#E4E4E7] border-b border-[#E4E4E7] pb-3 text-center text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <div className="py-2.5 sm:px-4 sm:py-1">
        <dt className="text-[#71717A]">{t("rating")}</dt>
        <dd className="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
          {average && (
            <span className="inline-flex items-center gap-1 font-semibold text-[#09090B] tabular-nums">
              <Star size={13} className="fill-amber-400 text-amber-500" aria-hidden /> {average}/5
            </span>
          )}
          <span className="text-[#52525B]">{t("ratingCount", { count: ratingCount })}</span>
        </dd>
      </div>
      <div className="py-2.5 sm:px-4 sm:py-1">
        <dt className="text-[#71717A]">{t("helpfulness")}</dt>
        <dd className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[#52525B] tabular-nums">
          <span>{t("likes", { count: likeCount })}</span>
          <span aria-hidden className="text-[#A1A1AA]">·</span>
          <span>{t("dislikes", { count: dislikeCount })}</span>
        </dd>
      </div>
      <div className="py-2.5 sm:px-4 sm:py-1">
        <dt className="text-[#71717A]">{t("comments")}</dt>
        <dd className="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
          <span className="font-semibold text-[#09090B] tabular-nums">{format.number(commentCount)}</span>
          <span className="text-[#52525B]">{t("includesReplies")}</span>
        </dd>
      </div>
    </dl>
  );
}

/** Danh sách kiểm duyệt bình luận và phản hồi của bài đang soạn. */
export function ArticleCommentsCard({ comments, feedback }: { comments: AdminArticleComment[]; feedback: ArticleFeedback }) {
  const t = useTranslations("AdminPage.cms");
  const format = useFormatter();
  const router = useRouter();
  const [replying, setReplying] = useState<AdminArticleComment | null>(null);
  const [hiding, setHiding] = useState<ModeratableComment | null>(null);
  const [deleting, setDeleting] = useState<DeleteCommentTarget | null>(null);

  const refresh = () => router.refresh();
  const moderate = useModerateComment(refresh);

  const formatDate = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: SHOP_TIME_ZONE,
    });

  const actions = (comment: ModeratableComment, root?: AdminArticleComment) => {
    const isPublic = comment.status === "APPROVED";
    const items: AppMenuEntry[] = [
      {
        key: "visibility",
        label: t(isPublic ? "comments.menu.hide" : "comments.menu.show"),
        icon: isPublic ? EyeOff : Eye,
        disabled: moderate.isPending,
        onSelect: () => {
          if (isPublic) setHiding(comment);
          else moderate.mutate({ commentId: comment.id, status: "APPROVED" });
        },
      },
      { type: "separator", key: "separator" },
      {
        key: "delete",
        label: t("comments.menu.delete"),
        icon: Trash2,
        tone: "danger",
        onSelect: () => setDeleting({
          id: comment.id,
          authorName: comment.authorName,
          isRoot: Boolean(root),
          replyCount: root?.replies.length ?? 0,
        }),
      },
    ];
    if (root) {
      items.unshift({ key: "reply", label: t("comments.menu.reply"), icon: MessageSquareReply, onSelect: () => setReplying(root) });
    }

    return (
      <AppMenu
        tone="admin"
        width={200}
        align="end"
        items={items}
        trigger={
          <button type="button" aria-label={t("comments.menu.label", { author: comment.authorName })} className={ADMIN_ROW_ICON_BUTTON_CLASS}>
            <MoreHorizontal size={18} aria-hidden />
          </button>
        }
      />
    );
  };

  return (
    <>
      <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
        <header className="mb-3 border-b border-[#E4E4E7] pb-3">
          <h2 className="text-lg font-semibold text-[#09090B]">{t("editor.sections.comments")}</h2>
          <p className="mt-0.5 text-xs text-[#71717A]">{t("editor.commentsDescription")}</p>
        </header>
        <ArticleFeedbackSummary {...feedback} />

        {comments.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#71717A]">{t("comments.emptyArticle")}</p>
        ) : (
          <ul className="divide-y divide-[#E4E4E7]">
            {comments.map((comment) => (
              <li key={comment.id} className="py-4 last:pb-0">
                <CommentEntry
                  authorName={comment.authorName}
                  authorEmail={comment.authorEmail}
                  status={comment.status}
                  statusLabel={t(`comments.status.${comment.status}`)}
                  content={comment.content}
                  createdAt={comment.createdAt}
                  formattedDate={formatDate(comment.createdAt)}
                  likeCount={comment.likeCount}
                  likesLabel={t("comments.stats.likes", { count: comment.likeCount })}
                  unansweredLabel={needsArticleCommentReply(comment) ? t("comments.unanswered") : undefined}
                  menu={actions(comment, comment)}
                />

                {comment.replies.length > 0 && (
                  <details className="group/replies mt-3">
                    <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md py-1 text-xs font-medium text-[#52525B] transition-colors hover:text-[#09090B] [&::-webkit-details-marker]:hidden">
                      <ChevronRight size={14} aria-hidden className="transition-transform group-open/replies:rotate-90" />
                      {t("comments.replySummary", { count: comment.replies.length })}
                    </summary>
                    <ul className="mt-2 divide-y divide-[#F4F4F5] border-l-2 border-[#E4E4E7] pl-4">
                      {comment.replies.map((reply) => (
                        <li key={reply.id} className="py-3 first:pt-1 last:pb-1">
                          <CommentEntry
                            authorName={reply.authorName}
                            authorEmail={reply.authorEmail}
                            status={reply.status}
                            statusLabel={t(`comments.status.${reply.status}`)}
                            authorBadge={reply.isAuthorReply ? t("comments.authorBadge") : undefined}
                            content={reply.content}
                            createdAt={reply.createdAt}
                            formattedDate={formatDate(reply.createdAt)}
                            likeCount={reply.likeCount}
                            likesLabel={t("comments.stats.likes", { count: reply.likeCount })}
                            menu={actions(reply)}
                          />
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ReplyCommentDialog comment={replying} onOpenChange={(open) => !open && setReplying(null)} onSuccess={refresh} />
      <AdminDialog
        open={Boolean(hiding)}
        onOpenChange={(next) => {
          if (!next && moderate.isPending) return;
          if (!next) setHiding(null);
        }}
        title={t("comments.hideDialog.title")}
        description={hiding?.authorName}
        footer={
          <>
            <button
              type="button"
              disabled={moderate.isPending}
              onClick={() => setHiding(null)}
              className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={moderate.isPending}
              onClick={() => {
                if (!hiding) return;
                moderate.mutate(
                  { commentId: hiding.id, status: "HIDDEN" },
                  { onSuccess: (res) => res.success && setHiding(null) }
                );
              }}
              className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
            >
              {t("comments.menu.hide")}
            </button>
          </>
        }
      >
        <p className="text-sm text-[#3F3F46]">{t("comments.hideDialog.body")}</p>
      </AdminDialog>
      <DeleteCommentDialog target={deleting} onOpenChange={(open) => !open && setDeleting(null)} onSuccess={refresh} />
    </>
  );
}

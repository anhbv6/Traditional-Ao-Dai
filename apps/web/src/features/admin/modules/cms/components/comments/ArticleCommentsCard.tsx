"use client";

import { useState, type ReactNode } from "react";
import {
  AtSign,
  Ban,
  Check,
  ChevronRight,
  ExternalLink,
  EyeOff,
  MessageSquareReply,
  MoreHorizontal,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, ADMIN_ROW_ICON_BUTTON_CLASS, AdminStatusText } from "@/features/admin/core/ui";
import { useModerateComment } from "../../hooks/useModerateComment";
import {
  type AdminArticleComment,
  type AdminArticleCommentReply,
  type AdminArticleCommentStatus,
  type AdminArticleRow,
} from "../../types/cms.types";
import { needsArticleCommentReply } from "../../utils/cmsRules";
import { COMMENT_STATUS_TONE } from "../dialog/CommentThreadDialog";
import { DeleteCommentDialog, type DeleteCommentTarget } from "../dialog/DeleteCommentDialog";
import { ModerateCommentDialog, type ModerateCommentTarget } from "../dialog/ModerateCommentDialog";
import { ReplyCommentDialog, type ReplyCommentMention } from "../dialog/ReplyCommentDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

export type ArticleFeedback = Pick<AdminArticleRow, "title" | "likeCount" | "dislikeCount" | "ratingSum" | "ratingCount" | "commentCount">;
type ModeratableComment = Pick<AdminArticleComment, "id" | "authorName" | "status">;

interface CommentEntryProps {
  authorName: string;
  authorEmail: string | null;
  status: AdminArticleCommentStatus;
  statusLabel: string;
  authorBadge?: string;
  mentionName?: string | null;
  content: string;
  moderationNote?: string | null;
  moderationNoteLabel?: string;
  createdAt: string;
  formattedDate: string;
  likeCount: number;
  dislikeCount: number;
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
  mentionName,
  content,
  moderationNote,
  moderationNoteLabel,
  createdAt,
  formattedDate,
  likeCount,
  dislikeCount,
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
            <AdminStatusText tone={COMMENT_STATUS_TONE[status]}>{statusLabel}</AdminStatusText>
          </div>
          {authorEmail && authorEmail !== authorName && (
            <p className="mt-0.5 wrap-anywhere text-xs text-[#71717A]">{authorEmail}</p>
          )}
        </div>
        {menu}
      </div>

      <p className="mt-2.5 whitespace-pre-line wrap-anywhere text-sm leading-relaxed text-[#27272A]">
        {mentionName && (
          <span className="mr-1.5 inline-flex items-center gap-0.5 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-xs font-medium text-[#18181B]">
            <AtSign size={11} aria-hidden />
            {mentionName}
          </span>
        )}
        {content}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#71717A] tabular-nums">
        <time dateTime={createdAt}>{formattedDate}</time>
        <span className="inline-flex items-center gap-1">
          <ThumbsUp size={12} aria-hidden /> {likeCount}
        </span>
        <span className="inline-flex items-center gap-1">
          <ThumbsDown size={12} aria-hidden /> {dislikeCount}
        </span>
        {unansweredLabel && <span className="font-medium text-amber-600">{unansweredLabel}</span>}
        {moderationNote && moderationNoteLabel && <span className="text-rose-700">{moderationNoteLabel}</span>}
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

/** Nội dung thống kê đánh giá & danh sách kiểm duyệt bình luận (dùng trong dialog chi tiết bài viết hoặc thẻ độc lập). */
export function ArticleCommentsContent({ comments, feedback }: { comments: AdminArticleComment[]; feedback: ArticleFeedback }) {
  const t = useTranslations("AdminPage.cms");
  const format = useFormatter();
  const router = useRouter();
  const [replyState, setReplyState] = useState<{ root: AdminArticleComment; mention?: ReplyCommentMention } | null>(null);
  const [moderating, setModerating] = useState<ModerateCommentTarget | null>(null);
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

  const actions = (comment: ModeratableComment, root: AdminArticleComment, replyItem?: AdminArticleCommentReply) => {
    const items: AppMenuEntry[] = [];
    if (comment.status !== "APPROVED") {
      items.push({
        key: "approve",
        label: t("comments.menu.approve"),
        icon: Check,
        disabled: moderate.isPending,
        onSelect: () => moderate.mutate({ commentId: comment.id, status: "APPROVED" }),
      });
    }

    items.push({
      key: "reply",
      label: replyItem ? t("comments.menu.replyWithTag", { name: replyItem.authorName }) : t("comments.menu.reply"),
      icon: MessageSquareReply,
      onSelect: () =>
        setReplyState({
          root,
          mention: replyItem
            ? { commentId: replyItem.id, authorName: replyItem.authorName, content: replyItem.content }
            : undefined,
        }),
    });

    if (comment.status === "APPROVED") {
      items.push({
        key: "hide",
        label: t("comments.menu.hide"),
        icon: EyeOff,
        onSelect: () => setModerating({ id: comment.id, authorName: comment.authorName, status: "HIDDEN" }),
      });
    }

    if (comment.status === "PENDING") {
      items.push({
        key: "reject",
        label: t("comments.menu.reject"),
        icon: Ban,
        tone: "danger",
        onSelect: () => setModerating({ id: comment.id, authorName: comment.authorName, status: "REJECTED" }),
      });
    }

    items.push(
      { type: "separator", key: "separator" },
      {
        key: "delete",
        label: t("comments.menu.delete"),
        icon: Trash2,
        tone: "danger",
        onSelect: () =>
          setDeleting({
            id: comment.id,
            authorName: comment.authorName,
            isRoot: !replyItem,
            replyCount: replyItem ? 0 : root.replies.length,
          }),
      }
    );

    return (
      <AppMenu
        tone="admin"
        width={220}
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
                moderationNote={comment.moderationNote}
                moderationNoteLabel={
                  comment.moderationNote ? t("comments.moderationNotePrefix", { note: comment.moderationNote }) : undefined
                }
                createdAt={comment.createdAt}
                formattedDate={formatDate(comment.createdAt)}
                likeCount={comment.likeCount}
                dislikeCount={comment.dislikeCount}
                unansweredLabel={needsArticleCommentReply(comment) ? t("comments.unanswered") : undefined}
                menu={actions(comment, comment)}
              />

              {comment.replies.length > 0 && (
                <details className="group/replies mt-3" open={comment.replies.some((r) => r.status === "PENDING")}>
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
                          mentionName={reply.replyToAuthorName}
                          content={reply.content}
                          moderationNote={reply.moderationNote}
                          moderationNoteLabel={
                            reply.moderationNote ? t("comments.moderationNotePrefix", { note: reply.moderationNote }) : undefined
                          }
                          createdAt={reply.createdAt}
                          formattedDate={formatDate(reply.createdAt)}
                          likeCount={reply.likeCount}
                          dislikeCount={reply.dislikeCount}
                          menu={actions(reply, comment, reply)}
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

      <ReplyCommentDialog
        comment={replyState?.root ?? null}
        mentionTarget={replyState?.mention ?? null}
        onOpenChange={(open) => !open && setReplyState(null)}
        onSuccess={refresh}
      />
      <ModerateCommentDialog
        target={moderating}
        onOpenChange={(open) => !open && setModerating(null)}
        onSuccess={refresh}
      />
      <DeleteCommentDialog target={deleting} onOpenChange={(open) => !open && setDeleting(null)} onSuccess={refresh} />
    </>
  );
}

/** Danh sách kiểm duyệt bình luận và phản hồi của bài đang soạn. */
export function ArticleCommentsCard({ comments, feedback }: { comments: AdminArticleComment[]; feedback: ArticleFeedback }) {
  const t = useTranslations("AdminPage.cms");
  return (
    <section className={cn(ADMIN_CARD_CLASS, "divide-y divide-dashed divide-[#E4E4E7]")}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[#09090B]">{t("editor.sections.comments")}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-[#71717A]">{t("editor.commentsDescription")}</p>
        </div>
        <Link
          href={`/admin/reviews/articles?search=${encodeURIComponent(feedback.title)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
        >
          {t("comments.openBoard")}
          <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
        </Link>
      </header>
      <div className="p-4 sm:p-5">
        <ArticleCommentsContent comments={comments} feedback={feedback} />
      </div>
    </section>
  );
}

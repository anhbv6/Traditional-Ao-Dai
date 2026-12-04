"use client";

import { useState } from "react";
import { ChevronRight, Eye, EyeOff, MessageSquareReply, MoreHorizontal, Star, ThumbsUp, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  ADMIN_CARD_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminFilterSelect,
  AdminSearchInput,
  AdminStatusText,
} from "@/features/admin/core/ui";
import { useModerateComment } from "../../hooks/useModerateComment";
import { type AdminArticleComment, type AdminArticleRow } from "../../types/cms.types";
import { needsArticleCommentReply } from "../../utils/cmsRules";
import { DeleteCommentDialog, type DeleteCommentTarget } from "../dialog/DeleteCommentDialog";
import { ReplyCommentDialog } from "../dialog/ReplyCommentDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";
const COMMENT_FILTERS = ["ALL", "UNANSWERED", "APPROVED", "HIDDEN"] as const;

type CommentFilter = (typeof COMMENT_FILTERS)[number];
type ArticleFeedback = Pick<AdminArticleRow, "likeCount" | "dislikeCount" | "ratingSum" | "ratingCount" | "commentCount">;
type ModeratableComment = Pick<AdminArticleComment, "id" | "authorName" | "status">;

function ArticleFeedbackSummary({ likeCount, dislikeCount, ratingSum, ratingCount, commentCount }: ArticleFeedback) {
  const t = useTranslations("AdminPage.cms.comments.stats");
  const format = useFormatter();
  const average = ratingCount > 0 ? format.number(ratingSum / ratingCount, { maximumFractionDigits: 1 }) : null;

  return (
    <dl className="grid gap-x-5 gap-y-3 border-y border-[#E4E4E7] py-3 text-xs sm:grid-cols-3">
      <div>
        <dt className="text-[#71717A]">{t("rating")}</dt>
        <dd className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          {average && (
            <span className="inline-flex items-center gap-1 font-semibold text-[#09090B] tabular-nums">
              <Star size={13} className="fill-amber-400 text-amber-500" aria-hidden /> {average}/5
            </span>
          )}
          <span className="text-[#52525B]">{t("ratingCount", { count: ratingCount })}</span>
        </dd>
      </div>
      <div>
        <dt className="text-[#71717A]">{t("helpfulness")}</dt>
        <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#52525B] tabular-nums">
          <span>{t("likes", { count: likeCount })}</span>
          <span aria-hidden className="text-[#A1A1AA]">·</span>
          <span>{t("dislikes", { count: dislikeCount })}</span>
        </dd>
      </div>
      <div>
        <dt className="text-[#71717A]">{t("comments")}</dt>
        <dd className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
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
  const [filter, setFilter] = useState<CommentFilter>("ALL");
  const [search, setSearch] = useState("");
  const [replying, setReplying] = useState<AdminArticleComment | null>(null);
  const [deleting, setDeleting] = useState<DeleteCommentTarget | null>(null);

  const refresh = () => router.refresh();
  const moderate = useModerateComment(refresh);
  const keyword = search.trim().toLowerCase();
  const counts = { ALL: comments.length, UNANSWERED: 0, APPROVED: 0, HIDDEN: 0 };
  const visibleComments = comments.filter((comment) => {
    const needsReply = needsArticleCommentReply(comment);
    counts[comment.status] += 1;
    if (needsReply) counts.UNANSWERED += 1;

    if (filter === "UNANSWERED" && !needsReply) return false;
    if ((filter === "APPROVED" || filter === "HIDDEN") && comment.status !== filter) return false;

    return !keyword || [comment, ...comment.replies].some(({ authorName, authorEmail, content }) =>
      [authorName, authorEmail, content].some((value) => value?.toLowerCase().includes(keyword))
    );
  });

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
        onSelect: () => moderate.mutate({ commentId: comment.id, status: isPublic ? "HIDDEN" : "APPROVED" }),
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
        <h2 className="mb-3 text-lg font-semibold text-[#09090B]">{t("editor.sections.comments")}</h2>
        <ArticleFeedbackSummary {...feedback} />

        {comments.length > 0 && (
          <div className="my-3 flex flex-wrap items-center gap-2">
            <AdminFilterSelect
              label={t("comments.column.state")}
              value={filter}
              onChange={setFilter}
              options={COMMENT_FILTERS.map((value) => ({
                value,
                label: `${t(`comments.filter.${value}`)} (${format.number(counts[value])})`,
              }))}
            />
            <AdminSearchInput
              value={search}
              onChange={setSearch}
              placeholder={t("comments.articleSearch")}
              className="w-full sm:max-w-xs"
            />
          </div>
        )}

        {visibleComments.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#71717A]">
            {t(comments.length === 0 ? "comments.emptyArticle" : "comments.noMatch")}
          </p>
        ) : (
          <ul className="divide-y divide-[#E4E4E7]">
            {visibleComments.map((comment) => (
              <li key={comment.id} className="py-3.5 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="wrap-anywhere text-sm font-semibold text-[#09090B]">{comment.authorName}</span>
                      {comment.authorEmail && comment.authorEmail !== comment.authorName && (
                        <span className="wrap-anywhere text-xs text-[#71717A]">{comment.authorEmail}</span>
                      )}
                      <time dateTime={comment.createdAt} className="text-xs text-[#71717A]">{formatDate(comment.createdAt)}</time>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <AdminStatusText tone={comment.status === "APPROVED" ? "success" : "neutral"}>
                        {t(`comments.status.${comment.status}`)}
                      </AdminStatusText>
                      {needsArticleCommentReply(comment) && (
                        <span className="text-xs font-medium text-amber-700">{t("comments.unanswered")}</span>
                      )}
                      {comment.likeCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#71717A] tabular-nums">
                          <ThumbsUp size={12} aria-hidden /> {t("comments.stats.likes", { count: comment.likeCount })}
                        </span>
                      )}
                    </div>
                  </div>
                  {actions(comment, comment)}
                </div>
                <p className="mt-2 whitespace-pre-line wrap-anywhere text-sm leading-relaxed text-[#3F3F46]">{comment.content}</p>

                {comment.replies.length > 0 && (
                  <details className="group/replies mt-2" open={keyword ? true : undefined}>
                    <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded py-1 text-xs font-medium text-[#52525B] hover:text-[#09090B] [&::-webkit-details-marker]:hidden">
                      <ChevronRight size={14} aria-hidden className="group-open/replies:rotate-90" />
                      {t("comments.replySummary", { count: comment.replies.length })}
                    </summary>
                    <ul className="mt-1 space-y-3 border-l border-[#E4E4E7] pl-3 sm:pl-4">
                      {comment.replies.map((reply) => (
                        <li key={reply.id} className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs">
                              <span className="wrap-anywhere font-semibold text-[#09090B]">{reply.authorName}</span>
                              {reply.isAuthorReply && <span className="text-[#71717A]">{t("comments.authorBadge")}</span>}
                              <time dateTime={reply.createdAt} className="text-[#71717A]">{formatDate(reply.createdAt)}</time>
                              {reply.status === "HIDDEN" && (
                                <AdminStatusText tone="neutral">{t("comments.status.HIDDEN")}</AdminStatusText>
                              )}
                            </div>
                            <p className="mt-1 whitespace-pre-line wrap-anywhere text-sm leading-relaxed text-[#3F3F46]">
                              {reply.content}
                            </p>
                          </div>
                          {actions(reply)}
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
      <DeleteCommentDialog target={deleting} onOpenChange={(open) => !open && setDeleting(null)} onSuccess={refresh} />
    </>
  );
}

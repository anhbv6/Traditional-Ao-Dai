"use client";

import { useState } from "react";
import { Eye, EyeOff, MessageSquare, MessageSquareReply, Star, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ADMIN_CARD_CLASS, ADMIN_ROW_ICON_BUTTON_CLASS, AdminStatusText, AdminTooltip } from "@/features/admin/core/ui";
import { useModerateComment } from "../../hooks/useModerateComment";
import { type AdminArticleComment, type AdminArticleRow } from "../../types/cms.types";
import { DeleteCommentDialog, type DeleteCommentTarget } from "../dialog/DeleteCommentDialog";
import { ReplyCommentDialog } from "../dialog/ReplyCommentDialog";

const SHOP_TIME_ZONE = "Asia/Ho_Chi_Minh";

type ArticleFeedback = Pick<AdminArticleRow, "likeCount" | "dislikeCount" | "ratingSum" | "ratingCount" | "commentCount">;

/** Thống kê tương tác đặt ngay trên danh sách bình luận. */
function ArticleFeedbackSummary({
  likeCount,
  dislikeCount,
  ratingSum,
  ratingCount,
  commentCount,
}: ArticleFeedback) {
  const t = useTranslations("AdminPage.cms");
  const format = useFormatter();
  const avg =
    ratingCount > 0
      ? format.number(ratingSum / ratingCount, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : "—";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-7 gap-y-3 rounded-lg bg-[#FAFAFA] px-4 py-3">
      <div className="flex items-center gap-2.5">
        <Star size={16} className="fill-amber-400 text-amber-500" aria-hidden />
        <div>
          <p className="text-xs text-[#71717A]">{t("comments.stats.rating")}</p>
          <p className="text-sm font-semibold text-[#09090B] tabular-nums">
            {avg}
            <span className="ml-1.5 text-2xs font-normal text-[#71717A]">
              ({t("comments.stats.ratingCount", { count: ratingCount })})
            </span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2.5">
        <MessageSquare size={15} className="text-[#71717A]" aria-hidden />
        <div>
          <p className="text-xs text-[#71717A]">{t("comments.stats.comments")}</p>
          <p className="text-sm font-semibold text-[#09090B] tabular-nums">
            {format.number(commentCount)}
            <span className="ml-1.5 text-2xs font-normal text-[#71717A]">{t("comments.stats.approvedHint")}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#52525B]">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <ThumbsUp size={14} className="text-emerald-600" aria-hidden />
          {t("comments.stats.likes", { count: likeCount })}
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <ThumbsDown size={14} className="text-[#71717A]" aria-hidden />
          {t("comments.stats.dislikes", { count: dislikeCount })}
        </span>
      </div>
    </div>
  );
}

/** Danh sách bình luận của riêng bài viết đang soạn, hỗ trợ trả lời / ẩn / hiện / xóa */
export function ArticleCommentsCard({ comments, feedback }: { comments: AdminArticleComment[]; feedback: ArticleFeedback }) {
  const t = useTranslations("AdminPage.cms");
  const format = useFormatter();
  const router = useRouter();
  const [replying, setReplying] = useState<AdminArticleComment | null>(null);
  const [deleting, setDeleting] = useState<DeleteCommentTarget | null>(null);

  const moderate = useModerateComment(() => router.refresh());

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

  return (
    <>
      <section className={cn(ADMIN_CARD_CLASS, "p-4 sm:p-5")}>
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#09090B]">
            {t("editor.sections.comments")} <span className="font-mono text-sm font-normal text-[#71717A]">({comments.length})</span>
          </h2>
        </header>

        <ArticleFeedbackSummary {...feedback} />

        {comments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E4E4E7] py-10 text-center text-sm text-[#71717A]">
            {t("comments.emptyArticle")}
          </p>
        ) : (
          <ul className="divide-y divide-dashed divide-[#E4E4E7]">
            {comments.map((comment) => (
              <li key={comment.id} className="py-4 first:pt-1 last:pb-1">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="max-w-full truncate text-sm font-semibold text-[#09090B]">{comment.authorName}</span>
                      {comment.authorEmail && <span className="max-w-full truncate text-xs text-[#71717A]">{comment.authorEmail}</span>}
                      <AdminStatusText tone={comment.status === "APPROVED" ? "success" : "neutral"}>
                        {t(`comments.status.${comment.status}`)}
                      </AdminStatusText>
                    </div>
                    <p
                      className={cn(
                        "mt-1.5 break-words whitespace-pre-line text-sm",
                        comment.status === "HIDDEN" ? "text-[#A1A1AA]" : "text-[#3F3F46]"
                      )}
                    >
                      {comment.content}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-2xs text-[#71717A]">
                      <span>{formatDate(comment.createdAt)}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <ThumbsUp size={12} aria-hidden />
                        {comment.likeCount}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-1 sm:justify-start">
                    <AdminTooltip content={t("comments.menu.reply")}>
                      <button
                        type="button"
                        onClick={() => setReplying(comment)}
                        aria-label={t("comments.menu.reply")}
                        className={ADMIN_ROW_ICON_BUTTON_CLASS}
                      >
                        <MessageSquareReply size={15} />
                      </button>
                    </AdminTooltip>
                    <AdminTooltip content={comment.status === "APPROVED" ? t("comments.menu.hide") : t("comments.menu.show")}>
                      <button
                        type="button"
                        disabled={moderate.isPending}
                        onClick={() =>
                          moderate.mutate({
                            commentId: comment.id,
                            status: comment.status === "APPROVED" ? "HIDDEN" : "APPROVED",
                          })
                        }
                        aria-label={comment.status === "APPROVED" ? t("comments.menu.hide") : t("comments.menu.show")}
                        className={ADMIN_ROW_ICON_BUTTON_CLASS}
                      >
                        {comment.status === "APPROVED" ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </AdminTooltip>
                    <AdminTooltip content={t("comments.menu.delete")}>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleting({
                            id: comment.id,
                            authorName: comment.authorName,
                            isRoot: true,
                            replyCount: comment.replies.length,
                          })
                        }
                        aria-label={t("comments.menu.delete")}
                        className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "text-rose-600 hover:bg-rose-50 hover:text-rose-700")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </AdminTooltip>
                  </div>
                </div>

                {comment.replies.length > 0 && (
                  <ul className="mt-3 space-y-2 border-l-2 border-[#E4E4E7] pl-4">
                    {comment.replies.map((reply) => (
                      <li key={reply.id} className="flex flex-col gap-2 rounded-lg bg-[#FAFAFA] px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="max-w-full truncate text-xs font-semibold text-[#09090B]">{reply.authorName}</span>
                            {reply.isAuthorReply && (
                              <span className="rounded bg-[#18181B] px-1.5 py-0.5 text-2xs font-medium text-white">
                                {t("comments.authorBadge")}
                              </span>
                            )}
                            {reply.status === "HIDDEN" && (
                              <AdminStatusText tone="neutral">{t("comments.status.HIDDEN")}</AdminStatusText>
                            )}
                          </div>
                          <p
                            className={cn(
                              "mt-1 break-words whitespace-pre-line text-sm",
                              reply.status === "HIDDEN" ? "text-[#A1A1AA]" : "text-[#3F3F46]"
                            )}
                          >
                            {reply.content}
                          </p>
                          <p className="mt-1 text-2xs text-[#71717A]">{formatDate(reply.createdAt)}</p>
                        </div>

                        <div className="flex shrink-0 items-center justify-end gap-0.5 sm:justify-start">
                          <AdminTooltip content={reply.status === "APPROVED" ? t("comments.menu.hide") : t("comments.menu.show")}>
                            <button
                              type="button"
                              disabled={moderate.isPending}
                              onClick={() =>
                                moderate.mutate({
                                  commentId: reply.id,
                                  status: reply.status === "APPROVED" ? "HIDDEN" : "APPROVED",
                                })
                              }
                              aria-label={reply.status === "APPROVED" ? t("comments.menu.hide") : t("comments.menu.show")}
                              className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7")}
                            >
                              {reply.status === "APPROVED" ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                          </AdminTooltip>
                          <AdminTooltip content={t("comments.menu.delete")}>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleting({
                                  id: reply.id,
                                  authorName: reply.authorName,
                                  isRoot: false,
                                  replyCount: 0,
                                })
                              }
                              aria-label={t("comments.menu.delete")}
                              className={cn(ADMIN_ROW_ICON_BUTTON_CLASS, "size-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700")}
                            >
                              <Trash2 size={14} />
                            </button>
                          </AdminTooltip>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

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

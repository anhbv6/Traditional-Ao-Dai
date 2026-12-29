"use client";

import React, { useMemo, useState, type FormEvent } from "react";
import { Rating, RoundedStar } from "@smastrom/react-rating";
import "@smastrom/react-rating/style.css";
import {
  Flag,
  LogIn,
  MoreHorizontal,
  PenLine,
  SendHorizontal,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { ActionButton } from "@/components/shared/ActionButton";
import { ActionLink } from "@/components/shared/ActionLink";
import { AppDialog } from "@/components/shared/AppDialog";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { InlineSelect } from "@/components/shared/InlineSelect";
import { TextAreaField } from "@/components/shared/TextAreaField";
import { TextField } from "@/components/shared/TextField";
import { showToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { type ArticleVoteValue, type PublicArticleComment } from "../../api/publicNews.api";
import { type ArticleEngagementController } from "../../hooks/useArticleEngagement";
import { NEWS_BLOCK_CLASS } from "./newsBlock";
import { NewsHelpful } from "./NewsHelpful";

const COMMENT_MAX_LENGTH = 500;
const REPLY_MAX_LENGTH = 500;
const PAGE_SIZE = 5;
const COMMENT_FORM_ID = "article-comment-dialog-form";

const ratingStyles = {
  itemShapes: RoundedStar,
  activeFillColor: "var(--rating)",
  inactiveFillColor: "color-mix(in oklab, var(--rating) 22%, transparent)",
};

type SortKey = "newest" | "top";

interface NewsEngagementProps {
  engagement: ArticleEngagementController;
}

/** Định dạng thời gian ngắn gọn dạng `10:41 25/12/26` theo múi giờ Việt Nam */
function formatTimestamp(iso: string, locale: "vi" | "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
  const day = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
  return `${time} ${day}`;
}

/**
 * Khối Đánh giá & Bình luận bài viết (giữ nguyên khung border + bg `--bg-card`):
 * - Đầu mục 2 cột: bên trái chấm sao trực tiếp cho bài viết, bên phải là khối "Bài viết này có hữu ích không?".
 * - Nút "Viết bình luận" mở `AppDialog` để gửi bình luận mới (bài viết không chấm sao theo từng bình luận).
 * - Cây bình luận giữ nguyên bố cục; phần tương tác (like/dislike, menu báo cáo/xóa, ô phản hồi 1 dòng nằm cuối nhánh) dùng chuẩn sản phẩm.
 */
export function NewsEngagement({ engagement }: NewsEngagementProps) {
  const tFeedback = useTranslations("NewsPage.feedback");
  const tComments = useTranslations("NewsPage.comments");
  const {
    locale,
    isAuthenticated,
    stats,
    viewer,
    comments,
    authDialogOpen,
    setAuthDialogOpen,
    requireSignedIn,
    toggleHelpfulVote,
    rateArticle,
    isVotingArticle,
    submitComment,
    isSubmittingComment,
    toggleCommentVote,
    deleteComment,
    isDeletingComment,
  } = engagement;

  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [commentDialogOpen, setCommentDialogOpen] = useState(false);
  const [draftContent, setDraftContent] = useState("");
  const [draftError, setDraftError] = useState<string | undefined>(undefined);

  // Phản hồi 1 dòng chuẩn bên sản phẩm (hỗ trợ @mention cả bình luận gốc lẫn phản hồi)
  const [replyTarget, setReplyTarget] = useState<{
    parentId: string;
    replyToCommentId?: string;
    authorName: string;
  } | null>(null);
  const [replyContent, setReplyContent] = useState("");

  // Hộp thoại xác nhận xóa / báo cáo
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);

  const averageRating = stats.ratingCount > 0 ? stats.ratingSum / stats.ratingCount : 0;
  const displayRatingText = stats.ratingCount > 0 ? averageRating.toFixed(1) : "0.0";

  const sorted = useMemo(
    () =>
      [...comments].sort((a, b) =>
        sortKey === "top" ? b.likeCount - a.likeCount || b.date.localeCompare(a.date) : b.date.localeCompare(a.date)
      ),
    [comments, sortKey]
  );
  const visible = sorted.slice(0, visibleCount);
  const remaining = sorted.length - visible.length;

  const sortOptions = useMemo(
    () => [
      { value: "newest" as const, label: tComments("sortNewest") },
      { value: "top" as const, label: tComments("sortTop") },
    ],
    [tComments]
  );

  const handleOpenCommentDialog = () => {
    if (!requireSignedIn()) return;
    setDraftContent("");
    setDraftError(undefined);
    setCommentDialogOpen(true);
  };

  const handleSubmitDialog = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draftContent.trim();
    if (trimmed.length < 2) {
      setDraftError(tComments("contentTooShort"));
      return;
    }
    try {
      await submitComment({ content: trimmed });
      setCommentDialogOpen(false);
      setDraftContent("");
      setDraftError(undefined);
    } catch {
      /* Giữ dialog mở để khách giữ nguyên nội dung nháp khi có lỗi */
    }
  };

  const handleOpenReply = (parentId: string, authorName: string, replyToCommentId?: string) => {
    if (!requireSignedIn()) return;
    setReplyTarget((current) => {
      if (current && current.parentId === parentId && current.replyToCommentId === replyToCommentId) {
        return null;
      }
      return { parentId, replyToCommentId, authorName };
    });
    setReplyContent("");
  };

  const handleSubmitReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!replyTarget) return;
    const trimmed = replyContent.trim();
    if (trimmed.length < 2) return;
    try {
      await submitComment({
        content: trimmed,
        parentId: replyTarget.parentId,
        replyToCommentId: replyTarget.replyToCommentId,
      });
      setReplyTarget(null);
      setReplyContent("");
    } catch {
      /* Lỗi đã báo qua toast trong hook */
    }
  };

  return (
    <section aria-labelledby="news-engagement-heading" className={NEWS_BLOCK_CLASS}>
      {/* Đầu mục 2 cột: Chấm sao bài viết bên trái · Bài viết hữu ích bên phải */}
      <div className="grid gap-6 border-b border-(--border) pb-7 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-10">
        <div>
          <h2
            id="news-engagement-heading"
            className="font-(family-name:--font-playfair) text-2xl font-semibold text-(--text-main)"
          >
            {tFeedback("title")}
          </h2>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Rating
              style={{ maxWidth: 148 }}
              value={viewer.rating ?? averageRating}
              onChange={rateArticle}
              isDisabled={isVotingArticle}
              itemStyles={ratingStyles}
              aria-label={tFeedback("yourRating")}
            />
            <div className="flex items-center gap-2 text-sm text-(--text-light)">
              <span>
                <strong className="font-semibold tabular-nums text-(--text-main)">{displayRatingText}</strong>{" "}
                {tFeedback("starsUnit")}
              </span>
              <span aria-hidden="true" className="h-3.5 w-px bg-(--border)" />
              <span>
                <strong className="font-semibold tabular-nums text-(--text-main)">{stats.ratingCount}</strong>{" "}
                {tFeedback("ratingsUnit", { count: stats.ratingCount })}
              </span>
            </div>
          </div>

          <p className="mt-2 text-xs text-(--text-light)">
            {viewer.rating ? tFeedback("rated", { score: viewer.rating }) : tFeedback("ratePrompt")}
          </p>

          {viewer.myPendingCommentCount > 0 ? (
            <p className="mt-1.5 text-xs text-(--primary-ink)">
              {tComments("pendingNotice", { count: viewer.myPendingCommentCount })}
            </p>
          ) : null}
        </div>

        <div className="sm:border-l sm:border-(--border) sm:pl-8">
          <NewsHelpful
            vote={viewer.vote}
            likeCount={stats.likeCount}
            dislikeCount={stats.dislikeCount}
            disabled={isVotingArticle}
            onToggle={toggleHelpfulVote}
          />
        </div>
      </div>

      {/* Thanh điều khiển: Sắp xếp + số bình luận bên trái · Nút Viết bình luận (mở dialog) bên phải */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <InlineSelect<SortKey>
            label={tComments("sortLabel")}
            options={sortOptions}
            value={sortKey}
            size="sm"
            align="start"
            onValueChange={setSortKey}
          />
          <span aria-hidden="true" className="h-4 w-px bg-(--border)" />
          <span className="text-xs text-(--text-light) tabular-nums">
            {tComments("countSummary", { count: stats.commentCount })}
          </span>
        </div>

        <ActionButton
          variant="dialog"
          size="sm"
          icon={<PenLine size={14} strokeWidth={1.7} />}
          onClick={handleOpenCommentDialog}
        >
          {tComments("writeComment")}
        </ActionButton>
      </div>

      {/* Cây bình luận (giữ nguyên bố cục cây, phản hồi & tương tác theo chuẩn bên sản phẩm) */}
      {visible.length > 0 ? (
        <ul className="mt-3 divide-y divide-(--border)">
          {visible.map((comment) => (
            <li key={comment.id}>
              <CommentTreeNode
                comment={comment}
                locale={locale}
                isSignedIn={isAuthenticated}
                commentVotes={viewer.commentVotes}
                replyTarget={replyTarget}
                replyContent={replyContent}
                isSubmittingReply={isSubmittingComment}
                onReplyContentChange={setReplyContent}
                onOpenReply={handleOpenReply}
                onCancelReply={() => {
                  setReplyTarget(null);
                  setReplyContent("");
                }}
                onSubmitReply={handleSubmitReply}
                onVoteComment={toggleCommentVote}
                onRequestDelete={setDeleteTargetId}
                onRequestReport={setReportTargetId}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-(--text-light)">{tComments("empty")}</p>
      )}

      {remaining > 0 ? (
        <div className="mt-2 flex justify-center border-t border-(--border) pt-5">
          <ActionButton type="button" variant="dialog" size="sm" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
            {tComments("showMore", { count: Math.min(remaining, PAGE_SIZE) })}
          </ActionButton>
        </div>
      ) : null}

      {/* Hộp thoại viết bình luận */}
      <AppDialog
        open={commentDialogOpen}
        onOpenChange={setCommentDialogOpen}
        dismissible={!isSubmittingComment}
        size="md"
        title={tComments("dialogTitle")}
        confirm={{
          label: tComments("submit"),
          form: COMMENT_FORM_ID,
          loading: isSubmittingComment,
        }}
        cancel={{ label: tComments("replyCancel") }}
      >
        <form id={COMMENT_FORM_ID} onSubmit={handleSubmitDialog} className="space-y-4">
          <TextAreaField
            appearance="underline"
            label={
              <>
                {tComments("contentLabel")}{" "}
                <span aria-hidden="true" className="text-(--destructive)">
                  *
                </span>
              </>
            }
            labelClassName="mb-1 text-[13px] font-medium normal-case tracking-normal text-(--text-main)"
            rows={2}
            autoResize
            maxLength={COMMENT_MAX_LENGTH}
            showCount
            value={draftContent}
            onValueChange={(value) => {
              setDraftContent(value);
              if (draftError) setDraftError(undefined);
            }}
            placeholder={tComments("placeholder")}
            textareaClassName="py-1.5 text-sm leading-6"
            error={draftError}
          />

          <p className="text-xs text-(--text-light)">{tComments("moderationHint")}</p>
        </form>
      </AppDialog>

      {/* Hộp thoại yêu cầu đăng nhập (giống bên sản phẩm) */}
      <AppDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        size="sm"
        icon={LogIn}
        title={tComments("loginTitle")}
        description={tComments("loginPrompt")}
        footer={
          <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
            <ActionLink
              href="/signin"
              variant="dialog"
              size="sm"
              icon={<UserPlus size={14} strokeWidth={1.7} />}
              onClick={() => setAuthDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              {tComments("registerAction")}
            </ActionLink>
            <ActionLink
              href="/login"
              variant="confirm"
              size="sm"
              icon={<LogIn size={14} strokeWidth={1.7} />}
              onClick={() => setAuthDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              {tComments("loginAction")}
            </ActionLink>
          </div>
        }
      />

      {/* Hộp thoại xác nhận báo cáo bình luận */}
      <AppDialog
        open={Boolean(reportTargetId)}
        onOpenChange={(open) => !open && setReportTargetId(null)}
        size="sm"
        tone="warning"
        icon={Flag}
        title={tComments("reportTitle")}
        description={tComments("reportDesc")}
        confirm={{
          label: tComments("reportConfirm"),
          onClick: () => {
            setReportTargetId(null);
            showToast.action(tComments("reported"));
          },
        }}
      />

      {/* Hộp thoại xác nhận xóa bình luận / phản hồi của chính mình */}
      <AppDialog
        open={Boolean(deleteTargetId)}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
        size="sm"
        tone="danger"
        title={tComments("deleteConfirmTitle")}
        description={tComments("deleteConfirmDesc")}
        confirm={{
          label: tComments("delete"),
          loading: isDeletingComment,
          onClick: async () => {
            if (!deleteTargetId) return;
            await deleteComment(deleteTargetId);
            setDeleteTargetId(null);
          },
        }}
      />
    </section>
  );
}

function Avatar({ name, src, size = "md" }: { name: string; src?: string | null; size?: "md" | "sm" }) {
  const sizeClass = size === "md" ? "size-9 text-xs" : "size-7 text-[11px]";
  if (src) {
    return (
      <span className={cn("relative shrink-0 overflow-hidden rounded-full bg-(--bg-secondary)", sizeClass)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh đại diện người dùng URL tùy ý */}
        <img src={src} alt="" className="size-full object-cover object-top" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-(--bg-secondary) font-semibold uppercase text-(--primary-ink)",
        sizeClass
      )}
    >
      {(name.trim().charAt(0) || "K").toUpperCase()}
    </span>
  );
}

function CommentTreeNode({
  comment,
  locale,
  isSignedIn,
  commentVotes,
  replyTarget,
  replyContent,
  isSubmittingReply,
  onReplyContentChange,
  onOpenReply,
  onCancelReply,
  onSubmitReply,
  onVoteComment,
  onRequestDelete,
  onRequestReport,
}: {
  comment: PublicArticleComment;
  locale: "vi" | "en";
  isSignedIn: boolean;
  commentVotes: Record<string, ArticleVoteValue>;
  replyTarget: { parentId: string; replyToCommentId?: string; authorName: string } | null;
  replyContent: string;
  isSubmittingReply: boolean;
  onReplyContentChange: (value: string) => void;
  onOpenReply: (parentId: string, authorName: string, replyToCommentId?: string) => void;
  onCancelReply: () => void;
  onSubmitReply: (event: FormEvent<HTMLFormElement>) => void;
  onVoteComment: (commentId: string, vote: ArticleVoteValue) => void;
  onRequestDelete: (id: string) => void;
  onRequestReport: (id: string) => void;
}) {
  const t = useTranslations("NewsPage.comments");
  const authorName = comment.author?.trim() || t("you");
  const isApproved = comment.status === "APPROVED";
  const myVote = commentVotes[comment.id] ?? null;
  const isReplyingHere = replyTarget?.parentId === comment.id;
  const isReplyingRoot = isReplyingHere && !replyTarget?.replyToCommentId;

  const menuItems = (isOwn: boolean, id: string): AppMenuEntry[] =>
    isOwn
      ? [{ key: "delete", label: t("delete"), icon: Trash2, tone: "danger", onSelect: () => onRequestDelete(id) }]
      : [{ key: "report", label: t("report"), icon: Flag, onSelect: () => onRequestReport(id) }];

  const renderReplyForm = (targetName: string, formKey: string) => (
    <form key={formKey} onSubmit={onSubmitReply} className="mt-2.5 w-full">
      <TextField
        appearance="underline"
        size="sm"
        maxLength={REPLY_MAX_LENGTH}
        autoFocus
        value={replyContent}
        onValueChange={onReplyContentChange}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onCancelReply();
          }
        }}
        placeholder={t("replyPlaceholder", { name: targetName })}
        aria-label={t("replyPlaceholder", { name: targetName })}
        inputClassName="text-[13px]"
        suffix={
          <span className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCancelReply}
              aria-label={t("replyCancel")}
              title={t("replyCancel")}
              className="grid size-6 cursor-pointer place-items-center text-(--text-light) transition-colors hover:text-(--text-main)"
            >
              <X size={14} strokeWidth={1.7} />
            </button>
            <button
              type="submit"
              disabled={isSubmittingReply || replyContent.trim().length < 2}
              aria-label={t("replySubmit")}
              title={t("replySubmit")}
              className="grid size-6 cursor-pointer place-items-center text-(--primary-ink) transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <SendHorizontal size={14} strokeWidth={1.8} />
            </button>
          </span>
        }
      />
    </form>
  );

  return (
    <article className="flex gap-3 py-5">
      <Avatar name={authorName} src={comment.avatar} />

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <p className="text-sm font-semibold text-(--text-main)">{authorName}</p>
            {comment.status === "PENDING" ? (
              <span className="border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                {t("pendingBadge")}
              </span>
            ) : null}
          </div>

          <AppMenu
            align="end"
            sideOffset={6}
            showArrow={false}
            width={156}
            items={menuItems(Boolean(comment.isOwn), comment.id)}
            trigger={
              <button
                type="button"
                aria-label={t("moreActions")}
                className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-[3px] text-(--text-light) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-main)"
              >
                <MoreHorizontal size={15} strokeWidth={1.7} />
              </button>
            }
          />
        </div>

        <p className="mt-1 whitespace-pre-line break-words text-sm leading-6 text-(--text-main)/90">{comment.content}</p>

        {/* Thanh tương tác giống ProductReviews: thời gian · like · dislike · phản hồi */}
        <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-(--text-light)">
          <time dateTime={comment.date} className="tabular-nums">
            {formatTimestamp(comment.date, locale)}
          </time>

          {isApproved ? (
            <>
              <button
                type="button"
                onClick={() => onVoteComment(comment.id, "LIKE")}
                aria-pressed={myVote === "LIKE"}
                aria-label={t("like")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                  myVote === "LIKE" && "font-medium text-(--primary-ink)"
                )}
              >
                <ThumbsUp size={13} strokeWidth={1.7} />
                <span>{comment.likeCount}</span>
              </button>

              <button
                type="button"
                onClick={() => onVoteComment(comment.id, "DISLIKE")}
                aria-pressed={myVote === "DISLIKE"}
                aria-label={t("dislike")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                  myVote === "DISLIKE" && "font-medium text-(--primary-ink)"
                )}
              >
                <ThumbsDown size={13} strokeWidth={1.7} />
                <span>{comment.dislikeCount}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenReply(comment.id, authorName)}
                className={cn(
                  "cursor-pointer font-medium transition-colors hover:text-(--primary-ink)",
                  isReplyingRoot ? "text-(--primary-ink)" : "text-(--text-main)"
                )}
              >
                {t("reply")}
              </button>
            </>
          ) : null}
        </div>

        {/* Ô phản hồi cấp 1: hiện ngay dưới bình luận gốc */}
        {isReplyingRoot && isSignedIn && replyTarget
          ? renderReplyForm(replyTarget.authorName, `${comment.id}-root`)
          : null}

        {/* Nhánh phản hồi 1 cấp giữ nguyên cấu trúc cây, tương tác giống bên sản phẩm */}
        {comment.replies.length > 0 ? (
          <ul className="mt-3.5 space-y-4 border-l-2 border-(--border) pl-4">
            {comment.replies.map((reply) => {
              const replyAuthor = reply.isAuthor ? "Thiên Canh" : reply.author?.trim() || t("you");
              const replyApproved = reply.status === "APPROVED";
              const replyVote = commentVotes[reply.id] ?? null;
              const isReplyingThisReply = isReplyingHere && replyTarget?.replyToCommentId === reply.id;

              return (
                <li key={reply.id} className="flex items-start gap-2.5">
                  <Avatar name={replyAuthor} src={reply.avatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="text-[13px] font-semibold text-(--text-main)">{replyAuthor}</p>
                        {reply.isAuthor ? (
                          <span className="bg-(--primary-color) px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[1px] text-white">
                            {t("authorBadge")}
                          </span>
                        ) : null}
                        {reply.status === "PENDING" ? (
                          <span className="border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                            {t("pendingBadge")}
                          </span>
                        ) : null}
                      </div>

                      {!reply.isAuthor ? (
                        <AppMenu
                          align="end"
                          sideOffset={6}
                          showArrow={false}
                          width={156}
                          items={menuItems(Boolean(reply.isOwn), reply.id)}
                          trigger={
                            <button
                              type="button"
                              aria-label={t("moreActions")}
                              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-[3px] text-(--text-light) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-main)"
                            >
                              <MoreHorizontal size={14} strokeWidth={1.7} />
                            </button>
                          }
                        />
                      ) : null}
                    </div>

                    <p className="mt-1 whitespace-pre-line break-words text-[13.5px] leading-6 text-(--text-main)/90">
                      {reply.replyToAuthor ? (
                        <span className="mr-1.5 font-medium text-(--primary-ink)">@{reply.replyToAuthor}</span>
                      ) : null}
                      {reply.content}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-(--text-light)">
                      <time dateTime={reply.date} className="tabular-nums">
                        {formatTimestamp(reply.date, locale)}
                      </time>

                      {replyApproved ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onVoteComment(reply.id, "LIKE")}
                            aria-pressed={replyVote === "LIKE"}
                            aria-label={t("like")}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                              replyVote === "LIKE" && "font-medium text-(--primary-ink)"
                            )}
                          >
                            <ThumbsUp size={13} strokeWidth={1.7} />
                            <span>{reply.likeCount}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onVoteComment(reply.id, "DISLIKE")}
                            aria-pressed={replyVote === "DISLIKE"}
                            aria-label={t("dislike")}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                              replyVote === "DISLIKE" && "font-medium text-(--primary-ink)"
                            )}
                          >
                            <ThumbsDown size={13} strokeWidth={1.7} />
                            <span>{reply.dislikeCount}</span>
                          </button>

                          {isApproved ? (
                            <button
                              type="button"
                              onClick={() => onOpenReply(comment.id, replyAuthor, reply.id)}
                              className={cn(
                                "cursor-pointer font-medium transition-colors hover:text-(--primary-ink)",
                                isReplyingThisReply ? "text-(--primary-ink)" : "text-(--text-main)"
                              )}
                            >
                              {t("reply")}
                            </button>
                          ) : null}
                        </>
                      ) : null}
                    </div>

                    {/* Ô phản hồi cấp 2: hiện ngay dưới chân phản hồi đang chọn */}
                    {isReplyingThisReply && isSignedIn && replyTarget
                      ? renderReplyForm(replyTarget.authorName, `${comment.id}-${reply.id}`)
                      : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </article>
  );
}

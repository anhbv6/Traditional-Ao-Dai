"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Ban, Check, EyeOff, MoreHorizontal, ThumbsDown, ThumbsUp, Trash2, UserRound } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { Link } from "@/i18n/routing";
import {
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  useAdminTimelineTarget,
  AdminButton,
  AdminDialog,
  AdminTextArea,
  type AdminStatusTone,
} from "@/features/admin/core/ui";
import { useModerateComment } from "../../hooks/useModerateComment";
import { type AdminArticleComment, type AdminArticleCommentReply, type AdminArticleCommentStatus } from "../../types/cms.types";
import { DeleteCommentDialog, type DeleteCommentTarget } from "./DeleteCommentDialog";
import { ModerateCommentDialog, type ModerateCommentTarget } from "./ModerateCommentDialog";
import { replyArticleCommentAction } from "../../actions/cms.actions";
import { useNotify } from "@/hooks/useNotify";
import { COMMENT_LIMITS } from "../../utils/cmsRules";

export const COMMENT_STATUS_TONE: Record<AdminArticleCommentStatus, AdminStatusTone> = {
  PENDING: "warning",
  APPROVED: "success",
  HIDDEN: "neutral",
  REJECTED: "danger",
};

/** Hiện bình luận theo bài viết, với phản hồi cùng một cấp. */
export function CommentThreadDialog({
  articleId,
  targetId,
  comments,
  onClose,
  onSuccess,
}: {
  articleId: string;
  targetId: string | null;
  comments: AdminArticleComment[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const format = useFormatter();
  const notify = useNotify();
  const isSingleComment = comments.length === 1 && comments[0].replies.length === 0;
  const timelineTargetRef = useAdminTimelineTarget();
  const listRef = useRef<HTMLUListElement>(null);
  const [listHeight, setListHeight] = useState<number>();
  const [draft, setDraft] = useState("");

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || comments.length <= 4) return;
    const visibleItems = Array.from(list.children).slice(0, 5);
    const measure = () => setListHeight(visibleItems.reduce((height, thread) => height + thread.getBoundingClientRect().height, 0));
    const observer = new ResizeObserver(measure);
    visibleItems.forEach((thread) => observer.observe(thread));
    measure();
    return () => observer.disconnect();
  }, [comments]);
  const [replyTarget, setReplyTarget] = useState<{ rootId: string; replyId?: string } | null>(null);
  const [moderating, setModerating] = useState<ModerateCommentTarget | null>(null);
  const [deleting, setDeleting] = useState<DeleteCommentTarget | null>(null);
  const moderate = useModerateComment(onSuccess);
  const submitReply = useMutation({
    mutationFn: (input: { commentId: string; replyToCommentId?: string; content: string }) =>
      replyArticleCommentAction(input),
    onSuccess: (result) => {
      if (!result.success) return notify.error(result.error, "ARTICLE_COMMENT_REPLY_FAILED");
      notify.success(t("toast.commentReplied"));
      setReplyTarget(null);
      setDraft("");
      onSuccess();
    },
    onError: () => notify.error("ARTICLE_COMMENT_REPLY_FAILED"),
  });

  const handleReply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!replyTarget || !draft.trim() || submitReply.isPending) return;
    submitReply.mutate({ commentId: replyTarget.rootId, replyToCommentId: replyTarget.replyId, content: draft.trim() });
  };

  const commentItem = (root: AdminArticleComment, reply?: AdminArticleCommentReply) => {
    const item = reply ?? root;
    const target = { id: item.id, authorName: item.authorName };
    const entries: AppMenuEntry[] = [];
    if (item.status === "APPROVED") {
      entries.push({ key: "hide", label: t("comments.menu.hide"), icon: EyeOff,
        onSelect: () => setModerating({ ...target, status: "HIDDEN" }) });
    } else {
      entries.push({ key: "approve", label: t("comments.menu.approve"), icon: Check,
        disabled: moderate.isPending, onSelect: () => moderate.mutate({ commentId: item.id, status: "APPROVED" }) });
    }
    if (item.status === "PENDING") {
      entries.push({ key: "reject", label: t("comments.menu.reject"), icon: Ban, tone: "danger",
        onSelect: () => setModerating({ ...target, status: "REJECTED" }) });
    }
    entries.push({ key: "delete", label: t("comments.menu.delete"), icon: Trash2, tone: "danger",
      onSelect: () => setDeleting({ ...target, isRoot: !reply, replyCount: reply ? 0 : root.replies.length }) });

    return (
      <div ref={item.id === targetId ? timelineTargetRef : undefined} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 rounded-md p-3">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#F4F4F5] text-[#71717A]">
              {item.authorAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element -- Ảnh đại diện có URL do người dùng cung cấp
                <img src={item.authorAvatar} alt="" loading="lazy" className="size-full object-cover" />
              ) : <UserRound size={16} aria-hidden />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#18181B]">{item.authorName}</p>
              {item.authorEmail && <p className="truncate text-xs text-[#71717A]">{item.authorEmail}</p>}
            </div>
            {item.status !== "APPROVED" && (
              <span className="ml-auto shrink-0 text-xs text-[#71717A]">{t(`comments.status.${item.status}`)}</span>
            )}
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#27272A]">
            {reply && <strong className="mr-2 font-medium">@{reply.replyToAuthorName ?? root.authorName}</strong>}
            {item.content}
          </p>
          {item.moderationNote && (
            <p className="mt-1 text-xs text-[#71717A]">{t("comments.moderationNotePrefix", { note: item.moderationNote })}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#71717A]">
            <time dateTime={item.createdAt}>
              {format.dateTime(new Date(item.createdAt), { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" })}
            </time>
            <span className="inline-flex items-center gap-1"><ThumbsUp size={13} aria-hidden />{item.likeCount}</span>
            <span className="inline-flex items-center gap-1"><ThumbsDown size={13} aria-hidden />{item.dislikeCount}</span>
            <button
              type="button"
              className="cursor-pointer rounded-sm font-medium text-[#3F3F46] hover:underline focus-visible:outline-2"
              disabled={submitReply.isPending}
              onClick={() => {
                setDraft("");
                setReplyTarget({ rootId: root.id, replyId: reply?.id });
              }}
            >
              {t("comments.replyAction")}
            </button>
          </div>
        </div>
        <AppMenu tone="admin" width={190} align="end" items={entries} trigger={
          <button type="button" className={ADMIN_ROW_ICON_BUTTON_CLASS}
            aria-label={t("comments.menu.label", { author: item.authorName })}>
            <MoreHorizontal size={16} aria-hidden />
          </button>
        } />
        {replyTarget?.rootId === root.id && replyTarget.replyId === reply?.id && (
          <form className="col-span-full mt-3 w-full min-w-0 space-y-2" onSubmit={handleReply} noValidate>
            <AdminTextArea
              aria-label={t("comments.replyAction")}
              placeholder={`@${item.authorName}`}
              rows={2}
              value={draft}
              maxLength={COMMENT_LIMITS.reply}
              onChange={(event) => setDraft(event.target.value)}
              disabled={submitReply.isPending}
            />
            <div className="flex justify-end gap-2">
              <AdminButton variant="secondary" type="button" disabled={submitReply.isPending} onClick={() => setReplyTarget(null)}>
                {t("cancel")}
              </AdminButton>
              <AdminButton variant="primary" type="submit" disabled={!draft.trim() || submitReply.isPending}>
                {t("comments.replyDialog.submit")}
              </AdminButton>
            </div>
          </form>
        )}
      </div>
    );
  };

  return (
    <>
      <AdminDialog
        open
        onOpenChange={(open) => !open && onClose()}
        size={comments.length > 0 ? "2xl" : "md"}
        title={t("comments.dialogTitle")}
        className={comments.length > 0 ? "max-h-[min(44rem,92dvh)]" : undefined}
        bodyClassName={`flex flex-col overflow-hidden px-5 py-4 sm:px-11 ${isSingleComment ? "justify-center" : ""}`}
        footer={
          <>
            <Link href={`/admin/cms/articles/${articleId}`} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
              {t("comments.viewArticle")}
            </Link>
            <AdminButton variant="secondary" onClick={onClose}>{t("comments.closeDialog")}</AdminButton>
          </>
        }
      >
        {comments.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#71717A]">{t("comments.articleEmpty")}</p>
        ) : (
          <ul
            ref={listRef}
            tabIndex={0}
            aria-label={t("comments.dialogTitle")}
            className="min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ maxHeight: comments.length > 4 ? listHeight : undefined }}
          >
            <li aria-hidden="true" className="space-y-2 px-3 pb-2">
              <div className="h-2 w-5/6 rounded-full bg-[#F4F4F5]" />
              <div className="h-2 w-3/5 rounded-full bg-[#E4E4E7]" />
            </li>
            {comments.map((comment) => (
              <li key={comment.id} className="py-4 pr-2">
                {commentItem(comment)}
                {comment.replies.length > 0 && (
                  <ul className="ml-2 mt-3 space-y-4 border-l border-[#E4E4E7] pl-4 sm:ml-4">
                    {comment.replies.map((reply) => <li key={reply.id}>{commentItem(comment, reply)}</li>)}
                  </ul>
                )}
              </li>
            ))}
            <li aria-hidden="true" className="space-y-2 px-3 pt-3">
              <div className="flex items-center gap-3">
                <div className="size-7 shrink-0 rounded-full bg-[#E4E4E7]" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="h-2 w-24 max-w-full rounded-full bg-[#E4E4E7]" />
                  <div className="h-2 w-40 max-w-full rounded-full bg-[#F4F4F5]" />
                </div>
              </div>
              <div className="h-2 w-3/5 rounded-full bg-[#F4F4F5]" />
            </li>
          </ul>
        )}
      </AdminDialog>
      <ModerateCommentDialog target={moderating} onOpenChange={(open) => !open && setModerating(null)} onSuccess={onSuccess} />
      <DeleteCommentDialog target={deleting} onOpenChange={(open) => !open && setDeleting(null)} onSuccess={onSuccess} />
    </>
  );
}

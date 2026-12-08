"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { AtSign } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
} from "@/features/admin/core/ui";
import { replyArticleCommentAction } from "../../actions/cms.actions";
import { type AdminArticleComment } from "../../types/cms.types";
import { COMMENT_LIMITS } from "../../utils/cmsRules";

export interface ReplyCommentMention {
  commentId: string;
  authorName: string;
  content: string;
}

/** Dialog trả lời 1 cấp dưới bình luận bài viết với tư cách tác giả / Thiên Canh, hỗ trợ @tag */
export function ReplyCommentDialog({
  comment,
  mentionTarget,
  onOpenChange,
  onSuccess,
}: {
  comment: AdminArticleComment | null;
  /** Người / phản hồi cụ thể được @tag trong cùng cấp 1 (mặc định là tác giả bình luận gốc) */
  mentionTarget?: ReplyCommentMention | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();
  const targetKey = `${comment?.id ?? ""}:${mentionTarget?.commentId ?? ""}`;
  const [prevKey, setPrevKey] = useState(targetKey);
  const [content, setContent] = useState("");
  const [showError, setShowError] = useState(false);

  if (prevKey !== targetKey) {
    setPrevKey(targetKey);
    setContent("");
    setShowError(false);
  }

  const effectiveMention: ReplyCommentMention | null = comment
    ? (mentionTarget ?? {
        commentId: comment.id,
        authorName: comment.authorName,
        content: comment.content,
      })
    : null;

  const reply = useMutation({
    mutationFn: () =>
      replyArticleCommentAction({
        commentId: comment!.id,
        content: content.trim(),
        replyToCommentId: effectiveMention?.commentId ?? null,
      }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_COMMENT_REPLY_FAILED");
      notify.success(t("toast.commentReplied"));
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error("ARTICLE_COMMENT_REPLY_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowError(true);
    if (!comment || !content.trim()) return;
    reply.mutate();
  };

  const articleTitle = comment ? ((locale === "en" && comment.articleTitleEn?.trim()) || comment.articleTitle) : undefined;

  return (
    <AdminDialog
      open={Boolean(comment)}
      onOpenChange={(next) => {
        if (!next && reply.isPending) return;
        onOpenChange(next);
      }}
      size="lg"
      title={t("comments.replyDialog.title")}
      description={comment ? `${comment.authorName} · ${articleTitle}` : undefined}
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            disabled={reply.isPending}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button type="submit" disabled={reply.isPending} className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}>
            {reply.isPending ? t("saving") : t("comments.replyDialog.submit")}
          </button>
        </>
      }
    >
      {comment && effectiveMention && (
        <div className="space-y-4">
          <div className="space-y-1.5 border-l-2 border-[#D4D4D8] pl-3">
            <p className="inline-flex items-center gap-1 text-xs font-medium text-[#18181B]">
              <AtSign size={12} aria-hidden />
              {t("comments.replyDialog.mentioning", { name: effectiveMention.authorName })}
            </p>
            <p className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-[#52525B]">
              {effectiveMention.content}
            </p>
          </div>
          <AdminTextArea
            autoFocus
            required
            label={t("comments.replyDialog.label")}
            placeholder={t("comments.replyDialog.placeholder")}
            rows={4}
            maxLength={COMMENT_LIMITS.reply}
            showCount
            countPosition="inside"
            value={content}
            onChange={(event) => setContent(event.target.value.slice(0, COMMENT_LIMITS.reply))}
            error={showError && !content.trim() ? t("comments.replyDialog.required") : undefined}
          />
        </div>
      )}
    </AdminDialog>
  );
}

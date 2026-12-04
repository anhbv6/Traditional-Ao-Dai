"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { MessageSquareReply } from "lucide-react";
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

/** Dialog trả lời bình luận gốc với tư cách tác giả / Thiên Canh */
export function ReplyCommentDialog({
  comment,
  onOpenChange,
  onSuccess,
}: {
  comment: AdminArticleComment | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const locale = useLocale();
  const notify = useNotify();
  const [prevId, setPrevId] = useState<string | null>(comment?.id ?? null);
  const [content, setContent] = useState("");
  const [showError, setShowError] = useState(false);

  const currentId = comment?.id ?? null;
  if (prevId !== currentId) {
    setPrevId(currentId);
    setContent("");
    setShowError(false);
  }

  const reply = useMutation({
    mutationFn: () => replyArticleCommentAction({ commentId: comment!.id, content: content.trim() }),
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
      {comment && (
        <div className="space-y-4">
          <p className="line-clamp-4 whitespace-pre-line border-l-2 border-[#D4D4D8] pl-3 text-sm leading-relaxed text-[#52525B]">
            {comment.content}
          </p>
          <div>
            <AdminTextArea
              autoFocus
              required
              label={t("comments.replyDialog.label")}
              placeholder={t("comments.replyDialog.placeholder")}
              rows={4}
              value={content}
              onChange={(event) => setContent(event.target.value.slice(0, COMMENT_LIMITS.reply))}
              error={showError && !content.trim() ? t("comments.replyDialog.required") : undefined}
            />
            <p className="mt-1 text-right font-mono text-2xs text-[#A1A1AA]">
              {content.length}/{COMMENT_LIMITS.reply}
            </p>
          </div>
        </div>
      )}
    </AdminDialog>
  );
}

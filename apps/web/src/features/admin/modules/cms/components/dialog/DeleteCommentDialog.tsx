"use client";

import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
} from "@/features/admin/core/ui";
import { deleteArticleCommentAction } from "../../actions/cms.actions";

export interface DeleteCommentTarget {
  id: string;
  authorName: string;
  isRoot: boolean;
  replyCount: number;
}

/** Dialog xác nhận xóa vĩnh viễn bình luận hoặc phản hồi */
export function DeleteCommentDialog({
  target,
  onOpenChange,
  onSuccess,
}: {
  target: DeleteCommentTarget | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const notify = useNotify();

  const remove = useMutation({
    mutationFn: () => deleteArticleCommentAction({ commentId: target!.id }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_COMMENT_DELETE_FAILED");
      notify.success(t("toast.commentDeleted"));
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error("ARTICLE_COMMENT_DELETE_FAILED"),
  });

  return (
    <AdminDialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next && remove.isPending) return;
        onOpenChange(next);
      }}
      tone="danger"
      title={t("comments.deleteDialog.title")}
      description={target?.authorName}
      footer={
        <>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
            className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
          >
            {t("comments.delete")}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#3F3F46]">
        {target?.isRoot && target.replyCount > 0
          ? t("comments.deleteDialog.bodyWithReplies", { count: target.replyCount })
          : t("comments.deleteDialog.body")}
      </p>
    </AdminDialog>
  );
}

"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { moderateArticleCommentAction } from "../actions/cms.actions";

export interface ModerateCommentInput {
  commentId: string;
  status: "APPROVED" | "HIDDEN" | "REJECTED";
  moderationNote?: string | null;
}

/** Hook dùng chung để duyệt / ẩn / từ chối bình luận hoặc phản hồi bài viết */
export function useModerateComment(onSuccess: () => void) {
  const t = useTranslations("AdminPage.cms");
  const notify = useNotify();

  return useMutation({
    mutationFn: (input: ModerateCommentInput) => moderateArticleCommentAction(input),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_COMMENT_UPDATE_FAILED");
      const toastKey =
        res.data.status === "APPROVED"
          ? "toast.commentShown"
          : res.data.status === "REJECTED"
            ? "toast.commentRejected"
            : "toast.commentHidden";
      notify.success(t(toastKey));
      onSuccess();
    },
    onError: () => notify.error("ARTICLE_COMMENT_UPDATE_FAILED"),
  });
}

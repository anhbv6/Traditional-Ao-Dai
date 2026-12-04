"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import { moderateArticleCommentAction } from "../actions/cms.actions";

/** Hook dùng chung để ẩn / hiện bình luận hoặc phản hồi bài viết */
export function useModerateComment(onSuccess: () => void) {
  const t = useTranslations("AdminPage.cms");
  const notify = useNotify();

  return useMutation({
    mutationFn: ({ commentId, status }: { commentId: string; status: "APPROVED" | "HIDDEN" }) =>
      moderateArticleCommentAction({ commentId, status }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "ARTICLE_COMMENT_UPDATE_FAILED");
      notify.success(res.data.status === "APPROVED" ? t("toast.commentShown") : t("toast.commentHidden"));
      onSuccess();
    },
    onError: () => notify.error("ARTICLE_COMMENT_UPDATE_FAILED"),
  });
}

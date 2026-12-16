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
import {
  deleteProductReviewAction,
  deleteProductReviewReplyAction,
} from "../../actions/productReviews.actions";

export interface DeleteProductReviewTarget {
  kind: "review" | "reply";
  id: string;
  authorName: string;
  replyCount?: number;
}

/** Dialog xác nhận xóa mềm đánh giá sản phẩm hoặc phản hồi 1 cấp */
export function DeleteProductReviewDialog({
  target,
  onOpenChange,
  onSuccess,
}: {
  target: DeleteProductReviewTarget | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.productReviews");
  const notify = useNotify();

  const mutation = useMutation({
    mutationFn: () =>
      target!.kind === "reply"
        ? deleteProductReviewReplyAction({ replyId: target!.id })
        : deleteProductReviewAction({ reviewId: target!.id }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "PRODUCT_REVIEW_DELETE_FAILED");
      notify.success(t("toast.deleted"));
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error("PRODUCT_REVIEW_DELETE_FAILED"),
  });

  const hasReplies = target?.kind === "review" && (target.replyCount ?? 0) > 0;

  return (
    <AdminDialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        onOpenChange(next);
      }}
      tone="danger"
      icon={Trash2}
      title={t(target?.kind === "reply" ? "deleteDialog.replyTitle" : "deleteDialog.title")}
      description={target?.authorName}
      footer={
        <>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
          >
            {mutation.isPending ? t("deleting") : t("deleteDialog.confirm")}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#3F3F46]">
        {hasReplies
          ? t("deleteDialog.bodyWithReplies", { count: target?.replyCount ?? 0 })
          : t("deleteDialog.body")}
      </p>
    </AdminDialog>
  );
}

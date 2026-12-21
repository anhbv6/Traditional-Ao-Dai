"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { MessageSquareReply } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
} from "@/features/admin/core/ui";
import { replyStoreReviewAction } from "../../actions/storeReviews.actions";
import { type AdminStoreReview } from "../../types/storeReviews.types";

/** Dialog phản hồi đánh giá cửa hàng */
export function ReplyStoreReviewDialog({
  review,
  onOpenChange,
  onSuccess,
}: {
  review: AdminStoreReview | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.storeReviews");
  const notify = useNotify();
  const [reply, setReply] = useState(review?.reply ?? "");
  const [showError, setShowError] = useState(false);

  const mutation = useMutation({
    mutationFn: () => replyStoreReviewAction({ reviewId: review!.id, reply }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "STORE_REVIEW_REPLY_FAILED");
      notify.success(t("toast.replied"));
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error("STORE_REVIEW_REPLY_FAILED"),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowError(true);
    if (reply.trim().length < 2) return;
    mutation.mutate();
  };

  return (
    <AdminDialog
      open={Boolean(review)}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        onOpenChange(next);
      }}
      icon={MessageSquareReply}
      title={t("replyDialog.title")}
      description={review?.authorName}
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
            type="submit"
            form="reply-store-review-form"
            disabled={mutation.isPending}
            className={ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {mutation.isPending ? t("saving") : t("replyDialog.submit")}
          </button>
        </>
      }
    >
      <form id="reply-store-review-form" onSubmit={handleSubmit} noValidate className="space-y-3">
        {review && (
          <blockquote className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-xs leading-relaxed text-[#52525B]">
            “{review.content}”
          </blockquote>
        )}
        <AdminTextArea
          required
          label={t("replyDialog.label")}
          rows={4}
          maxLength={1500}
          showCount
          countPosition="inside"
          value={reply}
          onValueChange={(next) => setReply(next.slice(0, 1500))}
          placeholder={t("replyDialog.placeholder")}
          error={showError && reply.trim().length < 2 ? t("replyDialog.required") : undefined}
        />
      </form>
    </AdminDialog>
  );
}

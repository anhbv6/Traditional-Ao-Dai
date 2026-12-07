"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Ban, EyeOff, MessageSquareReply, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
} from "@/features/admin/core/ui";
import {
  deleteStoreReviewAction,
  moderateStoreReviewAction,
  replyStoreReviewAction,
} from "../../actions/storeReviews.actions";
import { type AdminStoreReview } from "../../types/storeReviews.types";

/** Dialog phản hồi đánh giá cửa hàng dưới tên tiệm Thiên Canh */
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
      <form id="reply-store-review-form" onSubmit={handleSubmit} className="space-y-3">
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
          onChange={(event) => setReply(event.target.value.slice(0, 1500))}
          placeholder={t("replyDialog.placeholder")}
          error={showError && reply.trim().length < 2 ? t("replyDialog.required") : undefined}
        />
      </form>
    </AdminDialog>
  );
}

/** Dialog xác nhận Ẩn hoặc Từ chối đánh giá kèm ghi chú nội bộ truy vết */
export function ModerateStoreReviewDialog({
  target,
  onOpenChange,
  onSuccess,
}: {
  target: { review: AdminStoreReview; status: "HIDDEN" | "REJECTED" } | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.storeReviews");
  const notify = useNotify();
  const [note, setNote] = useState(target?.review.moderationNote ?? "");

  const mutation = useMutation({
    mutationFn: () =>
      moderateStoreReviewAction({
        reviewId: target!.review.id,
        status: target!.status,
        moderationNote: note,
      }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "STORE_REVIEW_MODERATE_FAILED");
      notify.success(t(target?.status === "REJECTED" ? "toast.rejected" : "toast.hidden"));
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error("STORE_REVIEW_MODERATE_FAILED"),
  });

  const isReject = target?.status === "REJECTED";

  return (
    <AdminDialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        onOpenChange(next);
      }}
      icon={isReject ? Ban : EyeOff}
      tone={isReject ? "danger" : "default"}
      title={t(isReject ? "moderateDialog.rejectTitle" : "moderateDialog.hideTitle")}
      description={target?.review.authorName}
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
            className={isReject ? ADMIN_DIALOG_DANGER_BUTTON_CLASS : ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {t(isReject ? "menu.reject" : "menu.hide")}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-[#3F3F46]">
          {t(isReject ? "moderateDialog.rejectBody" : "moderateDialog.hideBody")}
        </p>
        <AdminTextArea
          label={t("moderateDialog.noteLabel")}
          hint={t("moderateDialog.noteHint")}
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value.slice(0, 500))}
          placeholder={t("moderateDialog.notePlaceholder")}
        />
      </div>
    </AdminDialog>
  );
}

/** Dialog xác nhận xóa mềm đánh giá cửa hàng (giữ lịch sử trong DB & AuditLog) */
export function DeleteStoreReviewDialog({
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

  const mutation = useMutation({
    mutationFn: () => deleteStoreReviewAction({ reviewId: review!.id }),
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "STORE_REVIEW_DELETE_FAILED");
      notify.success(t("toast.deleted"));
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error("STORE_REVIEW_DELETE_FAILED"),
  });

  return (
    <AdminDialog
      open={Boolean(review)}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        onOpenChange(next);
      }}
      icon={Trash2}
      tone="danger"
      title={t("deleteDialog.title")}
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
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className={ADMIN_DIALOG_DANGER_BUTTON_CLASS}
          >
            {t("menu.delete")}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#3F3F46]">{t("deleteDialog.body")}</p>
    </AdminDialog>
  );
}

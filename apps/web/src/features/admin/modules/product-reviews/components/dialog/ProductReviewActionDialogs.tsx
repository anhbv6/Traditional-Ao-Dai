"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Ban, EyeOff, Trash2 } from "lucide-react";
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
  deleteProductReviewAction,
  deleteProductReviewReplyAction,
  moderateProductReviewAction,
  moderateProductReviewReplyAction,
} from "../../actions/productReviews.actions";
import { PRODUCT_REVIEW_LIMITS } from "../../schemas/productReviews.schemas";

export interface ModerateProductReviewTarget {
  kind: "review" | "reply";
  id: string;
  authorName: string;
  status: "HIDDEN" | "REJECTED";
}

export interface DeleteProductReviewTarget {
  kind: "review" | "reply";
  id: string;
  authorName: string;
  replyCount?: number;
}

/** Dialog ẩn hoặc từ chối đánh giá sản phẩm / phản hồi 1 cấp kèm lý do kiểm duyệt nội bộ */
export function ModerateProductReviewDialog({
  target,
  onOpenChange,
  onSuccess,
}: {
  target: ModerateProductReviewTarget | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.productReviews");
  const notify = useNotify();
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: () => {
      if (target!.kind === "reply") {
        return moderateProductReviewReplyAction({
          replyId: target!.id,
          status: target!.status,
          moderationNote: note.trim() || null,
        });
      }
      return moderateProductReviewAction({
        reviewId: target!.id,
        status: target!.status,
        moderationNote: note.trim() || null,
      });
    },
    onSuccess: (res) => {
      if (!res.success) return notify.error(res.error, "PRODUCT_REVIEW_MODERATE_FAILED");
      notify.success(t(target?.status === "REJECTED" ? "toast.rejected" : "toast.hidden"));
      setNote("");
      onOpenChange(false);
      onSuccess();
    },
    onError: () => notify.error("PRODUCT_REVIEW_MODERATE_FAILED"),
  });

  const isReject = target?.status === "REJECTED";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!target || mutation.isPending) return;
    mutation.mutate();
  };

  return (
    <AdminDialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        if (!next) setNote("");
        onOpenChange(next);
      }}
      icon={isReject ? Ban : EyeOff}
      tone={isReject ? "danger" : "default"}
      title={t(isReject ? "moderateDialog.rejectTitle" : "moderateDialog.hideTitle")}
      description={target?.authorName}
      onSubmit={handleSubmit}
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
            disabled={mutation.isPending}
            className={isReject ? ADMIN_DIALOG_DANGER_BUTTON_CLASS : ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {mutation.isPending ? t("saving") : t(isReject ? "menu.reject" : "menu.hide")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-[#3F3F46]">
          {t(isReject ? "moderateDialog.rejectBody" : "moderateDialog.hideBody")}
        </p>
        <AdminTextArea
          label={t("moderateDialog.noteLabel")}
          placeholder={t("moderateDialog.notePlaceholder")}
          rows={3}
          maxLength={PRODUCT_REVIEW_LIMITS.moderationNote}
          showCount
          countPosition="inside"
          value={note}
          onChange={(event) => setNote(event.target.value.slice(0, PRODUCT_REVIEW_LIMITS.moderationNote))}
        />
      </div>
    </AdminDialog>
  );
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

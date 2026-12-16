"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Ban, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNotify } from "@/hooks/useNotify";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
} from "@/features/admin/core/ui";
import { moderateStoreReviewAction } from "../../actions/storeReviews.actions";
import { type AdminStoreReview } from "../../types/storeReviews.types";

/** Dialog xác nhận Ẩn hoặc Từ chối đánh giá cửa hàng kèm ghi chú nội bộ truy vết */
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
          onValueChange={(next) => setNote(next.slice(0, 500))}
          placeholder={t("moderateDialog.notePlaceholder")}
        />
      </div>
    </AdminDialog>
  );
}

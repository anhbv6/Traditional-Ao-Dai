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
import { deleteStoreReviewAction } from "../../actions/storeReviews.actions";
import { type AdminStoreReview } from "../../types/storeReviews.types";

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

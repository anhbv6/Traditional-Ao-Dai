"use client";

import { useState, type FormEvent } from "react";
import { Ban, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ADMIN_DIALOG_DANGER_BUTTON_CLASS,
  ADMIN_DIALOG_PRIMARY_BUTTON_CLASS,
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  AdminDialog,
  AdminTextArea,
} from "@/features/admin/core/ui";
import { useModerateComment } from "../../hooks/useModerateComment";

export interface ModerateCommentTarget {
  id: string;
  authorName: string;
  status: "HIDDEN" | "REJECTED";
}

/** Dialog xác nhận ẩn hoặc từ chối bình luận / phản hồi bài viết kèm ghi chú kiểm duyệt nội bộ */
export function ModerateCommentDialog({
  target,
  onOpenChange,
  onSuccess,
}: {
  target: ModerateCommentTarget | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.cms");
  const [note, setNote] = useState("");
  const moderate = useModerateComment(() => {
    setNote("");
    onOpenChange(false);
    onSuccess();
  });

  const isReject = target?.status === "REJECTED";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!target || moderate.isPending) return;
    moderate.mutate({
      commentId: target.id,
      status: target.status,
      moderationNote: note.trim() || null,
    });
  };

  return (
    <AdminDialog
      open={Boolean(target)}
      onOpenChange={(next) => {
        if (!next && moderate.isPending) return;
        if (!next) setNote("");
        onOpenChange(next);
      }}
      icon={isReject ? Ban : EyeOff}
      tone={isReject ? "danger" : "default"}
      title={t(isReject ? "comments.rejectDialog.title" : "comments.hideDialog.title")}
      description={target?.authorName}
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            disabled={moderate.isPending}
            onClick={() => onOpenChange(false)}
            className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={moderate.isPending}
            className={isReject ? ADMIN_DIALOG_DANGER_BUTTON_CLASS : ADMIN_DIALOG_PRIMARY_BUTTON_CLASS}
          >
            {moderate.isPending
              ? t("saving")
              : t(isReject ? "comments.menu.reject" : "comments.menu.hide")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-[#3F3F46]">
          {t(isReject ? "comments.rejectDialog.body" : "comments.hideDialog.body")}
        </p>
        <AdminTextArea
          label={t("comments.moderateDialog.noteLabel")}
          placeholder={t("comments.moderateDialog.notePlaceholder")}
          rows={3}
          maxLength={300}
          showCount
          countPosition="inside"
          value={note}
          onChange={(event) => setNote(event.target.value.slice(0, 300))}
        />
      </div>
    </AdminDialog>
  );
}

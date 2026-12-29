"use client";

import { ExternalLink, MessageSquareText } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { ADMIN_DIALOG_SECONDARY_BUTTON_CLASS, AdminDialog } from "@/features/admin/core/ui";
import { type AdminArticleComment } from "../../types/cms.types";
import { ArticleCommentsContent, type ArticleFeedback } from "../comments/ArticleCommentsCard";

/** Dialog xem đánh giá & kiểm duyệt bình luận của bài viết (mở từ mục Tùy chọn ở cột Preview). */
export function ArticleCommentsDialog({
  open,
  onOpenChange,
  comments,
  feedback,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  comments: AdminArticleComment[];
  feedback: ArticleFeedback;
}) {
  const t = useTranslations("AdminPage.cms");

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={MessageSquareText}
      size="2xl"
      title={t("editor.sections.comments")}
      description={t("editor.commentsDescription")}
      footer={
        <>
          <Link
            href={`/admin/reviews/articles?search=${encodeURIComponent(feedback.title)}`}
            target="_blank"
            rel="noreferrer"
            className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#3F3F46] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            {t("comments.openBoard")}
            <ExternalLink size={12} className="text-[#A1A1AA]" aria-hidden />
          </Link>
          <button type="button" onClick={() => onOpenChange(false)} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
            {t("comments.closeDialog")}
          </button>
        </>
      }
    >
      <ArticleCommentsContent comments={comments} feedback={feedback} />
    </AdminDialog>
  );
}

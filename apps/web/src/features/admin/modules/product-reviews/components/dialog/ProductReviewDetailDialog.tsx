"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Ban, Check, EyeOff, MoreHorizontal, Star, ThumbsDown, ThumbsUp, Trash2, UserRound } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { useNotify } from "@/hooks/useNotify";
import { Link } from "@/i18n/routing";
import {
  ADMIN_DIALOG_SECONDARY_BUTTON_CLASS,
  ADMIN_ROW_ICON_BUTTON_CLASS,
  AdminButton,
  AdminDialog,
  AdminStatusText,
  AdminTextArea,
  type AdminStatusTone,
  useAdminTimelineTarget,
} from "@/features/admin/core/ui";
import {
  moderateProductReviewAction,
  moderateProductReviewReplyAction,
  replyProductReviewAction,
} from "../../actions/productReviews.actions";
import { PRODUCT_REVIEW_LIMITS } from "../../schemas/productReviews.schemas";
import {
  type AdminProductReview,
  type AdminProductReviewReply,
  type ProductReviewStatus,
} from "../../types/productReviews.types";
import {
  DeleteProductReviewDialog,
  type DeleteProductReviewTarget,
} from "./DeleteProductReviewDialog";
import {
  ModerateProductReviewDialog,
  type ModerateProductReviewTarget,
} from "./ModerateProductReviewDialog";

const STATUS_TONE: Record<ProductReviewStatus, AdminStatusTone> = {
  PENDING: "warning",
  APPROVED: "success",
  HIDDEN: "neutral",
  REJECTED: "danger",
};

/** Hiện mọi đánh giá, media và phản hồi một cấp của một sản phẩm. */
export function ProductReviewDetailDialog({
  productId,
  title,
  reviews,
  targetId,
  canOpenProduct,
  onClose,
  onSuccess,
}: {
  productId: string;
  title: string;
  reviews: AdminProductReview[];
  targetId: string | null;
  canOpenProduct: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const t = useTranslations("AdminPage.productReviews");
  const format = useFormatter();
  const notify = useNotify();
  const targetRef = useAdminTimelineTarget();
  const [replyTarget, setReplyTarget] = useState<{ reviewId: string; replyId?: string } | null>(null);
  const [draft, setDraft] = useState("");
  const [moderating, setModerating] = useState<ModerateProductReviewTarget | null>(null);
  const [deleting, setDeleting] = useState<DeleteProductReviewTarget | null>(null);

  const approve = useMutation({
    mutationFn: (target: { id: string; kind: "review" | "reply" }) =>
      target.kind === "review"
        ? moderateProductReviewAction({ reviewId: target.id, status: "APPROVED" })
        : moderateProductReviewReplyAction({ replyId: target.id, status: "APPROVED" }),
    onSuccess: (result) => {
      if (!result.success) return notify.error(result.error, "PRODUCT_REVIEW_MODERATE_FAILED");
      notify.success(t("toast.approved"));
      onSuccess();
    },
    onError: () => notify.error("PRODUCT_REVIEW_MODERATE_FAILED"),
  });

  const sendReply = useMutation({
    mutationFn: replyProductReviewAction,
    onSuccess: (result) => {
      if (!result.success) return notify.error(result.error, "PRODUCT_REVIEW_REPLY_FAILED");
      notify.success(t("toast.replied"));
      setReplyTarget(null);
      setDraft("");
      onSuccess();
    },
    onError: () => notify.error("PRODUCT_REVIEW_REPLY_FAILED"),
  });

  const submitReply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!replyTarget || !draft.trim() || sendReply.isPending) return;
    sendReply.mutate({ reviewId: replyTarget.reviewId, replyToReplyId: replyTarget.replyId, content: draft.trim() });
  };

  const reviewItem = (review: AdminProductReview, reply?: AdminProductReviewReply) => {
    const item = reply ?? review;
    const kind = reply ? "reply" : "review";
    const target = { id: item.id, authorName: item.authorName, kind } as const;
    const menu: AppMenuEntry[] = item.status === "APPROVED"
      ? [{ key: "hide", label: t("menu.hide"), icon: EyeOff,
          onSelect: () => setModerating({ ...target, status: "HIDDEN" }) }]
      : [{ key: "approve", label: t("menu.approve"), icon: Check,
          disabled: approve.isPending, onSelect: () => approve.mutate(target) }];
    if (item.status === "PENDING") {
      menu.push({ key: "reject", label: t("menu.reject"), icon: Ban, tone: "danger",
        onSelect: () => setModerating({ ...target, status: "REJECTED" }) });
    }
    menu.push({ key: "delete", label: t("menu.delete"), icon: Trash2, tone: "danger",
      onSelect: () => setDeleting({ ...target, replyCount: reply ? undefined : review.replies.length }) });

    const replyOpen = replyTarget?.reviewId === review.id && replyTarget.replyId === reply?.id;
    return (
      <article ref={item.id === targetId ? targetRef : undefined} className="space-y-3 rounded-lg p-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#F4F4F5] text-[#71717A]">
            {item.authorAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- Ảnh đại diện từ dữ liệu khách hàng
              <img src={item.authorAvatar} alt="" loading="lazy" className="size-full object-cover" />
            ) : <UserRound size={16} aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold text-[#18181B]">
              {item.authorName}
              {reply?.isShopReply && <span className="ml-2 text-xs font-medium text-[#71717A]">{t("badge.shopReply")}</span>}
            </p>
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              {item.authorEmail && (
                <span className="min-w-0 truncate text-xs text-[#71717A]">{item.authorEmail}</span>
              )}
              <AdminStatusText tone={STATUS_TONE[item.status]}>{t(`status.${item.status}`)}</AdminStatusText>
            </div>
            {!reply && (
              <span className="mt-1 flex gap-0.5" aria-label={t("filter.stars", { count: review.rating })}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} size={13} aria-hidden className={star <= review.rating ? "fill-amber-500 text-amber-600" : "text-[#A1A1AA]"} />
                ))}
              </span>
            )}
          </div>
          <AppMenu tone="admin" width={190} align="end" items={menu} trigger={
            <button type="button" className={ADMIN_ROW_ICON_BUTTON_CLASS}
              aria-label={t("menu.label", { author: item.authorName })}>
              <MoreHorizontal size={16} aria-hidden />
            </button>
          } />
        </div>

        <div className="space-y-2 sm:pl-12">
          {!reply && (
            <>
              {review.title && <h3 className="break-words text-sm font-semibold text-[#18181B]">{review.title}</h3>}
              {(review.isVerifiedPurchase || review.isCustomFit || review.variantLabel || review.orderNumber) && (
                <p className="flex flex-wrap gap-x-3 text-xs text-[#71717A]">
                  {review.isVerifiedPurchase && <span>{t("badge.verified")}</span>}
                  {review.isCustomFit && <span>{t("badge.customFit")}</span>}
                  {review.variantLabel && <span>{review.variantLabel}</span>}
                  {review.orderNumber && <span>{review.orderNumber}</span>}
                </p>
              )}
            </>
          )}
          {(reply || review.comment) && (
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#27272A]">
              {reply?.replyToAuthorName && <strong className="mr-2 font-medium">@{reply.replyToAuthorName}</strong>}
              {reply ? reply.content : review.comment}
            </p>
          )}
          {!reply && review.media.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {review.media.map((media, index) => (
                <li key={media.id} className="max-w-full">
                  {media.type === "VIDEO" ? (
                    <video controls playsInline preload="none" poster={media.thumbnailUrl ?? undefined} src={media.url}
                      aria-label={t("mediaLabel", { number: index + 1 })}
                      className="h-28 w-48 max-w-full rounded-md bg-[#18181B] object-contain" />
                  ) : (
                    <a href={media.url} target="_blank" rel="noreferrer" aria-label={t("mediaLabel", { number: index + 1 })}
                      className="block size-20 overflow-hidden rounded-md bg-[#F4F4F5] focus-visible:outline-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- Ảnh đính kèm do khách hàng tải lên */}
                      <img src={media.thumbnailUrl || media.url} alt="" loading="lazy" className="size-full object-cover" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
          {item.moderationNote && <p className="text-xs text-[#71717A]">{t("moderationNotePrefix", { note: item.moderationNote })}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#71717A]">
            <time dateTime={item.createdAt}>
              {format.dateTime(new Date(item.createdAt), { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" })}
            </time>
            <span className="inline-flex items-center gap-1"><ThumbsUp size={13} aria-hidden />{item.likeCount}</span>
            <span className="inline-flex items-center gap-1"><ThumbsDown size={13} aria-hidden />{item.dislikeCount}</span>
            <button type="button" aria-expanded={replyOpen} disabled={sendReply.isPending}
              className="cursor-pointer font-medium text-[#3F3F46] hover:underline"
              onClick={() => {
                if (replyOpen) {
                  setReplyTarget(null);
                } else {
                  setDraft("");
                  setReplyTarget({ reviewId: review.id, replyId: reply?.id });
                }
              }}>
              {t("menu.reply")}
            </button>
          </div>
          {replyOpen && (
            <form className="space-y-2 pt-1" onSubmit={submitReply} noValidate>
              <AdminTextArea aria-label={t("menu.reply")} placeholder={`@${item.authorName}`} rows={2}
                value={draft} maxLength={PRODUCT_REVIEW_LIMITS.reply}
                onChange={(event) => setDraft(event.target.value)} disabled={sendReply.isPending} />
              <div className="flex justify-end gap-2">
                <AdminButton variant="secondary" type="button" disabled={sendReply.isPending} onClick={() => setReplyTarget(null)}>
                  {t("cancel")}
                </AdminButton>
                <AdminButton variant="primary" type="submit" disabled={!draft.trim() || sendReply.isPending}>
                  {t("replyDialog.submit")}
                </AdminButton>
              </div>
            </form>
          )}
        </div>
      </article>
    );
  };

  return (
    <>
      <AdminDialog open onOpenChange={(open) => !open && onClose()} size={reviews.length ? "2xl" : "md"}
        title={t("reviewsDialogTitle")} description={title}
        className="max-h-[min(44rem,92dvh)]"
        footer={
          <>
            {canOpenProduct && (
              <Link href={`/admin/products/${productId}`} className={ADMIN_DIALOG_SECONDARY_BUTTON_CLASS}>
                {t("detailDialog.openProduct")}
              </Link>
            )}
            <AdminButton variant="secondary" onClick={onClose}>{t("closeDialog")}</AdminButton>
          </>
        }
      >
        {reviews.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#71717A]">{t("empty")}</p>
        ) : (
          <ul>
            <li aria-hidden="true" className="space-y-2 px-3 pb-2">
              <div className="h-2 w-5/6 rounded-full bg-[#F4F4F5]" />
              <div className="h-2 w-3/5 rounded-full bg-[#E4E4E7]" />
            </li>
            {reviews.map((review) => (
              <li key={review.id} className="py-3 first:pt-0 last:pb-0">
                {reviewItem(review)}
                {review.replies.length > 0 && (
                  <ul className="ml-3 mt-1 space-y-1 border-l border-[#E4E4E7] pl-3 sm:ml-14">
                    {review.replies.map((reply) => <li key={reply.id}>{reviewItem(review, reply)}</li>)}
                  </ul>
                )}
              </li>
            ))}
            <li aria-hidden="true" className="space-y-2 px-3 pt-3">
              <div className="flex items-center gap-3">
                <div className="size-7 shrink-0 rounded-full bg-[#E4E4E7]" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="h-2 w-24 max-w-full rounded-full bg-[#E4E4E7]" />
                  <div className="h-2 w-40 max-w-full rounded-full bg-[#F4F4F5]" />
                </div>
              </div>
              <div className="h-2 w-3/5 rounded-full bg-[#F4F4F5]" />
            </li>
          </ul>
        )}
      </AdminDialog>
      <ModerateProductReviewDialog target={moderating} onOpenChange={(open) => !open && setModerating(null)} onSuccess={onSuccess} />
      <DeleteProductReviewDialog target={deleting} onOpenChange={(open) => !open && setDeleting(null)} onSuccess={onSuccess} />
    </>
  );
}

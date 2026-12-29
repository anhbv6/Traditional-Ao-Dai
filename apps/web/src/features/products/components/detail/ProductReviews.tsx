"use client";

import { memo, useMemo, useState } from "react";
import Image from "next/image";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Flag,
  LogIn,
  MoreHorizontal,
  Pencil,
  PenLine,
  SendHorizontal,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Rating, RoundedStar } from "@smastrom/react-rating";
import "@smastrom/react-rating/style.css";
import {
  PRODUCT_REVIEW_DEFAULT_LIMIT,
  PRODUCT_REVIEW_MAX_MEDIA,
  type CatalogPaginationMeta,
  type CatalogReview,
  type CatalogReviewItem,
  type CatalogReviewReply,
  type CatalogReviewSummary,
  type CreateProductReviewPayload,
  type HelpfulVoteValue,
  type ProductReviewSortOption,
  type PublicProductReviews,
} from "@repo/shared/catalog";
import { ActionLink } from "@/components/shared/ActionLink";
import { ActionButton } from "@/components/shared/ActionButton";
import { AppDialog } from "@/components/shared/AppDialog";
import { AppMenu, type AppMenuEntry } from "@/components/shared/AppMenu";
import { InlineSelect } from "@/components/shared/InlineSelect";
import { MediaUploader, type MediaItem } from "@/components/shared/MediaUploader";
import { TextAreaField } from "@/components/shared/TextAreaField";
import { TextField } from "@/components/shared/TextField";
import { showToast } from "@/components/ui/toast";
import { useAuthStore } from "@/features/auth";
import { compressClientImage, uploadImageApi } from "@/features/upload";
import { useNotify } from "@/hooks/useNotify";
import { cn } from "@/lib/utils";
import {
  createProductReviewApi,
  createProductReviewReplyApi,
  deleteProductReviewApi,
  deleteProductReviewReplyApi,
  fetchProductReviews,
  voteProductReviewApi,
  voteProductReviewReplyApi,
} from "../../api/catalog.api";

const ratingStyles = {
  itemShapes: RoundedStar,
  activeFillColor: "var(--rating)",
  inactiveFillColor: "color-mix(in oklab, var(--rating) 22%, transparent)",
};

const STAR_LEVELS = [5, 4, 3, 2, 1] as const;
/** Nạp tối đa 20 đánh giá ở truy vấn gốc để lọc & sắp xếp tức thì phía client khi sản phẩm có ≤ 20 đánh giá */
const BASE_FETCH_LIMIT = Math.max(PRODUCT_REVIEW_DEFAULT_LIMIT, 20);
const REVIEW_FORM_ID = "product-review-dialog-form";

type ReviewsQueryResult = { data: PublicProductReviews; meta: CatalogPaginationMeta };

interface ProductReviewsProps {
  slug: string;
  locale: "vi" | "en";
  initialReviews: CatalogReview[];
  initialReviewCount: number;
  initialRating: string;
}

/** Định dạng thời gian ngắn gọn dạng `10:41 25/12/26` theo múi giờ Việt Nam */
function formatReviewTimestamp(iso: string, locale: "vi" | "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
  const day = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
  return `${time} ${day}`;
}

/** Chuyển dữ liệu đánh giá SSR ban đầu sang định dạng đầy đủ để hiển thị ngay không nhấp nháy */
function mapInitialReviews(initial: CatalogReview[]): CatalogReviewItem[] {
  return initial.map((r) => ({
    id: r.id,
    author: r.author,
    authorAvatar: null,
    rating: r.rating,
    title: r.title,
    content: r.content,
    variant: r.variant,
    isCustomFit: false,
    verified: r.verified,
    status: "APPROVED",
    likeCount: 0,
    dislikeCount: 0,
    replyCount: r.shopReply ? 1 : 0,
    myVote: null,
    isMine: false,
    createdAt: r.date,
    media: r.images.map((url, idx) => ({ id: `${r.id}-m-${idx}`, type: "IMAGE", url, thumbnailUrl: null })),
    replies: r.shopReply
      ? [
          {
            id: `${r.id}-shop-reply`,
            author: "Thiên Canh",
            authorAvatar: null,
            isShopReply: true,
            content: r.shopReply,
            replyToAuthor: null,
            replyToReplyId: null,
            likeCount: 0,
            dislikeCount: 0,
            myVote: null,
            isMine: false,
            createdAt: r.date,
          },
        ]
      : [],
  }));
}

/** Tính trước bảng phân bố sao từ dữ liệu SSR để thanh mốc 5→1 sao hiển thị ngay từ lần render đầu */
function buildInitialSummary(
  initial: CatalogReview[],
  initialCount: number,
  initialRating: string
): CatalogReviewSummary {
  const breakdown: Record<"1" | "2" | "3" | "4" | "5", number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let withMediaCount = 0;
  let verifiedCount = 0;
  for (const r of initial) {
    const key = String(Math.round(r.rating)) as "1" | "2" | "3" | "4" | "5";
    if (key in breakdown) breakdown[key] += 1;
    if (r.images.length > 0) withMediaCount += 1;
    if (r.verified) verifiedCount += 1;
  }
  return {
    average: parseFloat(initialRating) || 0,
    totalCount: initialCount,
    withMediaCount,
    verifiedCount,
    breakdown,
  };
}

/** Tính toán lạc quan bộ đếm thích / không thích để phản hồi ngay 0ms khi bấm */
function applyOptimisticVote(
  currentVote: HelpfulVoteValue | null,
  nextVote: HelpfulVoteValue | null,
  likeCount: number,
  dislikeCount: number
) {
  let nextLike = likeCount;
  let nextDislike = dislikeCount;
  if (currentVote === "LIKE") nextLike = Math.max(0, nextLike - 1);
  if (currentVote === "DISLIKE") nextDislike = Math.max(0, nextDislike - 1);
  if (nextVote === "LIKE") nextLike += 1;
  if (nextVote === "DISLIKE") nextDislike += 1;
  return { myVote: nextVote, likeCount: nextLike, dislikeCount: nextDislike };
}

/** Lọc & sắp xếp tức thì trên client khi toàn bộ đánh giá của sản phẩm đã nằm trong bộ nhớ */
function filterAndSortReviewsClient(
  allReviews: CatalogReviewItem[],
  opts: {
    rating?: number;
    hasMedia: boolean;
    sort: ProductReviewSortOption;
  }
): CatalogReviewItem[] {
  const filtered = allReviews.filter((item) => {
    if (opts.rating !== undefined && item.rating !== opts.rating) return false;
    if (opts.hasMedia && item.media.length === 0) return false;
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (opts.sort === "highest") return b.rating - a.rating || timeDiff;
    if (opts.sort === "lowest") return a.rating - b.rating || timeDiff;
    if (opts.sort === "helpful") return b.likeCount - a.likeCount || timeDiff;
    return timeDiff;
  });
  return sorted;
}

/** Ảnh đại diện tròn cho người bình luận / phản hồi (giữ đúng token storefront) */
function CommentAvatar({
  src,
  isShopReply = false,
  size = "md",
}: {
  src: string | null;
  isShopReply?: boolean;
  size?: "md" | "sm";
}) {
  const dim = size === "md" ? "size-9 sm:size-10" : "size-8";
  if (isShopReply) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          dim,
          "grid shrink-0 place-items-center rounded-full border border-(--primary-color)/25 bg-(--primary-color)/10 text-xs font-semibold tracking-wider text-(--primary-ink)"
        )}
      >
        TC
      </span>
    );
  }
  if (src) {
    return (
      <span
        className={cn(
          dim,
          "block shrink-0 overflow-hidden rounded-full border border-(--border) bg-(--bg-secondary)"
        )}
      >
        {/* URL ảnh đại diện người dùng có thể đến từ nhiều nguồn ngoài remotePatterns */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="size-full object-cover" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        dim,
        "grid shrink-0 place-items-center rounded-full border border-(--border)/70 bg-(--bg-secondary) text-(--text-light)"
      )}
    >
      <User size={size === "md" ? 17 : 15} strokeWidth={1.6} />
    </span>
  );
}

interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  onSubmit: (payload: CreateProductReviewPayload) => Promise<void>;
}

/** Hộp thoại viết đánh giá mới — hỗ trợ tải tối đa 5 ảnh lên Cloudinary (`folder=reviews`) trước khi gửi */
function WriteReviewDialog({ open, onOpenChange, isPending, onSubmit }: ReviewDialogProps) {
  const t = useTranslations("Product.details");
  const notify = useNotify();
  const [draftRating, setDraftRating] = useState(5);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const busy = isPending || isUploading;

  const resetDraft = () => {
    mediaItems.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setDraftRating(5);
    setDraftTitle("");
    setDraftContent("");
    setMediaItems([]);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (draftRating < 1) {
      showToast.error(t("ratingRequired"));
      return;
    }
    if (draftContent.trim().length < 5) {
      showToast.error(t("reviewRequired"));
      return;
    }

    let uploadedMedia: CreateProductReviewPayload["media"];
    if (mediaItems.length > 0) {
      setIsUploading(true);
      try {
        const compressedFiles: File[] = [];
        for (const item of mediaItems) {
          const compressed = await compressClientImage(item.file);
          if (!compressed.success) {
            notify.error(compressed.error);
            return;
          }
          compressedFiles.push(compressed.file);
        }

        const results = await Promise.all(
          compressedFiles.map((file) => uploadImageApi(file, "reviews"))
        );
        uploadedMedia = results.map((res) => ({
          type: "IMAGE" as const,
          url: res.data.url,
        }));
      } catch (err) {
        notify.error(err, "IMAGE_UPLOAD_FAILED");
        return;
      } finally {
        setIsUploading(false);
      }
    }

    try {
      await onSubmit({
        rating: draftRating,
        title: draftTitle.trim() || undefined,
        comment: draftContent.trim(),
        media: uploadedMedia,
      });
      onOpenChange(false);
    } catch {
      /* Giữ hộp thoại mở và bảo toàn nội dung nháp khi gửi thất bại */
    }
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      onClosed={resetDraft}
      dismissible={!busy}
      size="md"
      title={t("addReview")}
      confirm={{
        label: t("submitReview"),
        form: REVIEW_FORM_ID,
        loading: busy,
      }}
      cancel={{ label: t("replyCancel") }}
    >
      <form id={REVIEW_FORM_ID} onSubmit={handleSubmit} className="space-y-5">
        {/* Tiêu đề ngắn (chiếm phần còn lại) + dải sao gọn bên phải */}
        <div className="flex flex-wrap items-end gap-4">
          <TextField
            appearance="underline"
            label={t("reviewTitleLabel")}
            labelClassName="text-[13px] font-medium normal-case tracking-normal text-(--text-main)"
            fieldClassName="mt-1"
            maxLength={140}
            value={draftTitle}
            onValueChange={setDraftTitle}
            placeholder={t("reviewTitlePlaceholder")}
            className="min-w-[200px] flex-1"
            inputClassName="py-1.5 text-sm"
          />
          <div className="shrink-0 pb-1.5">
            <Rating
              style={{ maxWidth: 118 }}
              value={draftRating}
              onChange={setDraftRating}
              itemStyles={ratingStyles}
              aria-label={t("yourRating")}
            />
          </div>
        </div>

        <TextAreaField
          appearance="underline"
          label={
            <>
              {t("reviewLabel")}{" "}
              <span aria-hidden="true" className="text-(--destructive)">
                *
              </span>
            </>
          }
          labelClassName="mb-1 text-[13px] font-medium normal-case tracking-normal text-(--text-main)"
          rows={1}
          autoResize
          maxLength={2000}
          showCount
          value={draftContent}
          onValueChange={setDraftContent}
          placeholder={t("reviewPlaceholder")}
          textareaClassName="py-1.5 text-sm leading-6"
        />

        <MediaUploader
          label={t("reviewPhotosLabel")}
          labelClassName="text-[13px] font-medium normal-case tracking-normal text-(--text-main)"
          items={mediaItems}
          onItemsChange={setMediaItems}
          maxFiles={PRODUCT_REVIEW_MAX_MEDIA}
          maxImageMB={5}
          maxVideoMB={0}
        />
      </form>
    </AppDialog>
  );
}

interface ReviewListProps {
  reviews: CatalogReviewItem[];
  locale: "vi" | "en";
  isDimmed: boolean;
  isSignedIn: boolean;
  replyTarget: { reviewId: string; replyToReplyId?: string; authorName: string } | null;
  replyContent: string;
  isSubmittingReply: boolean;
  onReplyContentChange: (value: string) => void;
  onOpenReply: (reviewId: string, authorName: string, replyToReplyId?: string) => void;
  onCancelReply: () => void;
  onSubmitReply: (event: React.FormEvent) => void;
  onVoteReview: (review: CatalogReviewItem, vote: HelpfulVoteValue) => void;
  onVoteReply: (reviewId: string, reply: CatalogReviewReply, vote: HelpfulVoteValue) => void;
  onPreviewImage: (url: string) => void;
  onRequestEdit: (target: { kind: "review"; reviewId: string } | { kind: "reply"; reviewId: string; replyId: string }) => void;
  onRequestReport: (target: { kind: "review"; reviewId: string } | { kind: "reply"; reviewId: string; replyId: string }) => void;
  onRequestDelete: (target: { kind: "review"; reviewId: string } | { kind: "reply"; reviewId: string; replyId: string }) => void;
}

/** Tách riêng danh sách bình luận với React.memo */
const ReviewList = memo(function ReviewList({
  reviews,
  locale,
  isDimmed,
  isSignedIn,
  replyTarget,
  replyContent,
  isSubmittingReply,
  onReplyContentChange,
  onOpenReply,
  onCancelReply,
  onSubmitReply,
  onVoteReview,
  onVoteReply,
  onPreviewImage,
  onRequestEdit,
  onRequestReport,
  onRequestDelete,
}: ReviewListProps) {
  const t = useTranslations("Product.details");

  const buildMenuItems = (
    isMine: boolean,
    target: { kind: "review"; reviewId: string } | { kind: "reply"; reviewId: string; replyId: string }
  ): AppMenuEntry[] => {
    if (isMine) {
      return [
        { key: "edit", label: t("reviewEdit"), icon: Pencil, onSelect: () => onRequestEdit(target) },
        { type: "separator", key: "sep" },
        { key: "delete", label: t("reviewDelete"), icon: Trash2, tone: "danger", onSelect: () => onRequestDelete(target) },
      ];
    }
    return [{ key: "report", label: t("reviewReport"), icon: Flag, onSelect: () => onRequestReport(target) }];
  };

  return (
    <ul className={cn("space-y-8 transition-opacity duration-150", isDimmed && "opacity-65")}>
      {reviews.map((review) => {
        const authorName = review.author || t("guestReviewer");
        const isReplyingHere = replyTarget?.reviewId === review.id;
        return (
          <li key={review.id}>
            <div className="flex items-start gap-3.5">
              <CommentAvatar src={review.authorAvatar} size="md" />

              <div className="min-w-0 flex-1">
                {/* Hàng 1: Tên tác giả + nhãn Đã mua bên phải tên + menu ... */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold leading-5 text-(--text-main)">{authorName}</p>
                      {review.verified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-(--primary-ink)">
                          <BadgeCheck size={13} strokeWidth={1.8} />
                          <span>{t("verifiedPurchaseShort")}</span>
                        </span>
                      ) : null}
                    </div>

                    {/* Hàng 2: Số sao + phân loại sản phẩm */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-(--text-light)">
                      <Rating style={{ maxWidth: 78 }} value={review.rating} itemStyles={ratingStyles} readOnly />
                      {review.variant ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{review.variant}</span>
                        </>
                      ) : null}
                      {review.isCustomFit && !review.variant?.toLowerCase().includes("may") ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{t("customSize")}</span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <AppMenu
                    align="end"
                    sideOffset={6}
                    showArrow={false}
                    width={168}
                    items={buildMenuItems(review.isMine, { kind: "review", reviewId: review.id })}
                    trigger={
                      <button
                        type="button"
                        aria-label={t("reviewMoreActions")}
                        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-[3px] text-(--text-light) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-main)"
                      >
                        <MoreHorizontal size={16} strokeWidth={1.7} />
                      </button>
                    }
                  />
                </div>

                {/* Hàng 3: Tiêu đề đánh giá (nổi hơn thân bài) + nội dung đánh giá */}
                {review.title ? (
                  <p className="mt-2.5 text-[15px] font-semibold leading-6 text-(--text-main)">
                    {review.title}
                  </p>
                ) : null}

                {review.content ? (
                  <p
                    className={cn(
                      "whitespace-pre-line text-sm leading-6 text-(--text-main)/85",
                      review.title ? "mt-1" : "mt-2"
                    )}
                  >
                    {review.content}
                  </p>
                ) : null}

                {/* Ảnh / video thực tế */}
                {review.media.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {review.media.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onPreviewImage(item.url)}
                        className="group/img relative size-[76px] cursor-zoom-in overflow-hidden rounded-[4px] border border-(--border)/70 bg-(--bg-secondary)"
                      >
                        <Image
                          src={item.thumbnailUrl || item.url}
                          alt=""
                          fill
                          unoptimized
                          sizes="76px"
                          className="object-cover transition-transform duration-300 group-hover/img:scale-105"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}

                {/* Thanh tương tác đáy: thời gian · like · dislike · phản hồi */}
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-(--text-light)">
                  <time dateTime={review.createdAt} className="tabular-nums">
                    {formatReviewTimestamp(review.createdAt, locale)}
                  </time>

                  <button
                    type="button"
                    onClick={() => onVoteReview(review, "LIKE")}
                    aria-pressed={review.myVote === "LIKE"}
                    aria-label={t("helpfulYes")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                      review.myVote === "LIKE" && "font-medium text-(--primary-ink)"
                    )}
                  >
                    <ThumbsUp size={14} strokeWidth={1.7} />
                    <span>{review.likeCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onVoteReview(review, "DISLIKE")}
                    aria-pressed={review.myVote === "DISLIKE"}
                    aria-label={t("helpfulNo")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                      review.myVote === "DISLIKE" && "font-medium text-(--primary-ink)"
                    )}
                  >
                    <ThumbsDown size={14} strokeWidth={1.7} />
                    <span>{review.dislikeCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenReply(review.id, authorName)}
                    className="cursor-pointer font-medium text-(--text-main) transition-colors hover:text-(--primary-ink)"
                  >
                    {t("reply")}
                  </button>
                </div>

                {/* Ô phản hồi 1 dòng kéo dài hết chiều ngang — chỉ hiện icon gửi + Enter để gửi, Esc để đóng */}
                {isReplyingHere && isSignedIn ? (
                  <form onSubmit={onSubmitReply} className="mt-2.5 w-full">
                    <TextField
                      appearance="underline"
                      size="sm"
                      maxLength={1000}
                      autoFocus
                      value={replyContent}
                      onValueChange={onReplyContentChange}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          onCancelReply();
                        }
                      }}
                      placeholder={t("replyPlaceholder", { name: replyTarget.authorName })}
                      aria-label={t("replyPlaceholder", { name: replyTarget.authorName })}
                      inputClassName="text-[13px]"
                      suffix={
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={onCancelReply}
                            aria-label={t("replyCancel")}
                            title={t("replyCancel")}
                            className="grid size-6 cursor-pointer place-items-center text-(--text-light) transition-colors hover:text-(--text-main)"
                          >
                            <X size={14} strokeWidth={1.7} />
                          </button>
                          <button
                            type="submit"
                            disabled={isSubmittingReply || replyContent.trim().length < 2}
                            aria-label={t("replySubmit")}
                            title={t("replySubmit")}
                            className="grid size-6 cursor-pointer place-items-center text-(--primary-ink) transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <SendHorizontal size={14} strokeWidth={1.8} />
                          </button>
                        </span>
                      }
                    />
                  </form>
                ) : null}

                {/* Luồng phản hồi 1 cấp (nằm trong khung comment cha) */}
                {review.replies.length > 0 ? (
                  <ul className="mt-3.5 space-y-4 border-l border-(--border) pl-4 sm:pl-5">
                    {review.replies.map((reply) => {
                      const replyAuthor = reply.isShopReply
                        ? "Thiên Canh"
                        : reply.author || t("guestReviewer");
                      return (
                        <li key={reply.id} className="flex items-start gap-3">
                          <CommentAvatar src={reply.authorAvatar} isShopReply={reply.isShopReply} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[13px] font-semibold leading-5 text-(--text-main)">
                                  {replyAuthor}
                                </span>
                                {reply.isShopReply ? (
                                  <span className="text-xs font-medium text-(--primary-ink)">
                                    {t("shopBadge")}
                                  </span>
                                ) : null}
                              </div>
                              {!reply.isShopReply ? (
                                <AppMenu
                                  align="end"
                                  sideOffset={6}
                                  showArrow={false}
                                  width={168}
                                  items={buildMenuItems(reply.isMine, {
                                    kind: "reply",
                                    reviewId: review.id,
                                    replyId: reply.id,
                                  })}
                                  trigger={
                                    <button
                                      type="button"
                                      aria-label={t("reviewMoreActions")}
                                      className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-[3px] text-(--text-light) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-main)"
                                    >
                                      <MoreHorizontal size={15} strokeWidth={1.7} />
                                    </button>
                                  }
                                />
                              ) : null}
                            </div>

                            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-(--text-main)/90">
                              {reply.replyToAuthor ? (
                                <span className="mr-1.5 font-medium text-(--primary-ink)">
                                  @{reply.replyToAuthor}
                                </span>
                              ) : null}
                              {reply.content}
                            </p>

                            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-(--text-light)">
                              <time dateTime={reply.createdAt} className="tabular-nums">
                                {formatReviewTimestamp(reply.createdAt, locale)}
                              </time>

                              <button
                                type="button"
                                onClick={() => onVoteReply(review.id, reply, "LIKE")}
                                aria-pressed={reply.myVote === "LIKE"}
                                aria-label={t("helpfulYes")}
                                className={cn(
                                  "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                                  reply.myVote === "LIKE" && "font-medium text-(--primary-ink)"
                                )}
                              >
                                <ThumbsUp size={13} strokeWidth={1.7} />
                                <span>{reply.likeCount}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onVoteReply(review.id, reply, "DISLIKE")}
                                aria-pressed={reply.myVote === "DISLIKE"}
                                aria-label={t("helpfulNo")}
                                className={cn(
                                  "inline-flex cursor-pointer items-center gap-1.5 tabular-nums transition-colors hover:text-(--primary-ink)",
                                  reply.myVote === "DISLIKE" && "font-medium text-(--primary-ink)"
                                )}
                              >
                                <ThumbsDown size={13} strokeWidth={1.7} />
                                <span>{reply.dislikeCount}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenReply(review.id, replyAuthor, reply.id)}
                                className="cursor-pointer font-medium text-(--text-main) transition-colors hover:text-(--primary-ink)"
                              >
                                {t("reply")}
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
});

/**
 * Khu đánh giá & bình luận phía dưới trang chi tiết sản phẩm:
 * - Đầu mục 2 phần: tổng điểm + dải 5 sao nổi bật bên trái, thanh phân bố 5→1 sao bấm để lọc trực tiếp bên phải.
 * - Thanh điều khiển: Sắp xếp + Có ảnh / video bên trái, nút Viết đánh giá (mở AppDialog) bên phải.
 * - Tối ưu tốc độ: lọc & sắp xếp tức thì 0ms phía client khi sản phẩm có ≤ 20 đánh giá, vote lạc quan 0ms.
 */
export default function ProductReviews({
  slug,
  locale,
  initialReviews,
  initialReviewCount,
  initialRating,
}: ProductReviewsProps) {
  const t = useTranslations("Product.details");
  const notify = useNotify();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  // Bộ lọc & phân trang
  const [page, setPage] = useState(1);
  const [ratingFilter, setRatingFilter] = useState<number | undefined>(undefined);
  const [hasMediaOnly, setHasMediaOnly] = useState(false);
  const [sort, setSort] = useState<ProductReviewSortOption>("newest");

  // Hộp thoại viết đánh giá / yêu cầu đăng nhập / xem ảnh phóng to / báo cáo / xác nhận xóa
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<
    | { kind: "review"; reviewId: string }
    | { kind: "reply"; reviewId: string; replyId: string }
    | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "review"; reviewId: string }
    | { kind: "reply"; reviewId: string; replyId: string }
    | null
  >(null);

  // Biểu mẫu phản hồi 1 cấp
  const [replyTarget, setReplyTarget] = useState<{
    reviewId: string;
    replyToReplyId?: string;
    authorName: string;
  } | null>(null);
  const [replyContent, setReplyContent] = useState("");

  const fallbackReviews = useMemo(() => mapInitialReviews(initialReviews), [initialReviews]);
  const fallbackSummary = useMemo(
    () => buildInitialSummary(initialReviews, initialReviewCount, initialRating),
    [initialReviews, initialReviewCount, initialRating]
  );

  // 1. Truy vấn gốc (nạp tối đa 20 đánh giá + summary + viewer) — giữ cache 2 phút
  const baseQueryKey = useMemo(
    () => ["product-reviews", slug, "base", user?.id ?? null] as const,
    [slug, user?.id]
  );

  const { data: baseResult } = useQuery<ReviewsQueryResult>({
    queryKey: baseQueryKey,
    queryFn: ({ signal }) =>
      fetchProductReviews(slug, { page: 1, limit: BASE_FETCH_LIMIT, sort: "newest" }, signal),
    staleTime: 2 * 60_000,
    gcTime: 10 * 60_000,
  });

  // Toàn bộ đánh giá nằm gọn trong truy vấn gốc (≤ 20) → lọc & sắp xếp tức thì phía client
  const hasCompleteClientDataset = Boolean(baseResult && baseResult.meta.totalPages <= 1);
  const hasActiveFilters = ratingFilter !== undefined || hasMediaOnly;
  const needsServerQuery =
    !hasCompleteClientDataset && (page > 1 || hasActiveFilters || sort !== "newest");

  // 2. Truy vấn lọc / phân trang phía server (chỉ bật khi sản phẩm có > 20 đánh giá)
  const filteredQueryKey = useMemo(
    () =>
      [
        "product-reviews",
        slug,
        "filtered",
        {
          page,
          rating: ratingFilter ?? null,
          hasMedia: hasMediaOnly || null,
          sort,
          viewer: user?.id ?? null,
        },
      ] as const,
    [slug, page, ratingFilter, hasMediaOnly, sort, user?.id]
  );

  const { data: filteredResult, isFetching: isFetchingFiltered, isPlaceholderData } = useQuery<ReviewsQueryResult>({
    queryKey: filteredQueryKey,
    queryFn: ({ signal }) =>
      fetchProductReviews(
        slug,
        {
          page,
          limit: PRODUCT_REVIEW_DEFAULT_LIMIT,
          rating: ratingFilter,
          hasMedia: hasMediaOnly ? true : undefined,
          sort,
        },
        signal
      ),
    enabled: needsServerQuery,
    placeholderData: keepPreviousData,
    staleTime: 2 * 60_000,
    gcTime: 10 * 60_000,
  });

  const activeQueryKey = needsServerQuery ? filteredQueryKey : baseQueryKey;
  const summary = filteredResult?.data.summary ?? baseResult?.data.summary ?? fallbackSummary;
  const viewer = filteredResult?.data.viewer ?? baseResult?.data.viewer;

  const clientReviews = useMemo(() => {
    const source = baseResult?.data.reviews ?? fallbackReviews;
    return filterAndSortReviewsClient(source, {
      rating: ratingFilter,
      hasMedia: hasMediaOnly,
      sort,
    });
  }, [baseResult?.data.reviews, fallbackReviews, ratingFilter, hasMediaOnly, sort]);

  const reviews = needsServerQuery
    ? (filteredResult?.data.reviews ?? clientReviews)
    : clientReviews;

  const meta = needsServerQuery ? filteredResult?.meta : baseResult?.meta;

  const displayTotalCount = summary.totalCount;
  const displayAverage = summary.average;
  const displayRatingText = displayTotalCount > 0 ? displayAverage.toFixed(1) : "0.0";

  const invalidateReviews = () => {
    void queryClient.invalidateQueries({ queryKey: ["product-reviews", slug] });
  };

  /** Cập nhật lạc quan trên mọi cache query của sản phẩm hiện tại */
  const updateCachedReviews = (updater: (items: CatalogReviewItem[]) => CatalogReviewItem[]) => {
    const patch = (prev: ReviewsQueryResult | undefined) => {
      if (!prev) return prev;
      return {
        ...prev,
        data: {
          ...prev.data,
          reviews: updater(prev.data.reviews),
        },
      };
    };
    queryClient.setQueryData<ReviewsQueryResult | undefined>(baseQueryKey, patch);
    if (needsServerQuery) {
      queryClient.setQueryData<ReviewsQueryResult | undefined>(activeQueryKey, patch);
    }
  };

  // Gửi đánh giá mới (trong AppDialog)
  const createReviewMutation = useMutation({
    mutationFn: (payload: CreateProductReviewPayload) =>
      createProductReviewApi(slug, payload),
    onSuccess: (res) => {
      showToast.action(notify.translateError(res.message, "PRODUCT_REVIEW_CREATED"));
      invalidateReviews();
    },
    onError: (err) => notify.error(err),
  });

  // Gửi phản hồi 1 cấp
  const createReplyMutation = useMutation({
    mutationFn: ({ reviewId, replyToReplyId, content }: { reviewId: string; replyToReplyId?: string; content: string }) =>
      createProductReviewReplyApi(slug, reviewId, { content, replyToReplyId }),
    onSuccess: (res) => {
      showToast.action(notify.translateError(res.message, "PRODUCT_REVIEW_REPLY_CREATED"));
      setReplyTarget(null);
      setReplyContent("");
      invalidateReviews();
    },
    onError: (err) => notify.error(err),
  });

  // Bình chọn Hữu ích / Không hữu ích cho đánh giá (optimistic update 0ms)
  const voteReviewMutation = useMutation({
    mutationFn: ({ reviewId, vote }: { reviewId: string; vote: HelpfulVoteValue | null }) =>
      voteProductReviewApi(slug, reviewId, vote),
    onMutate: async ({ reviewId, vote }) => {
      const prevBase = queryClient.getQueryData<ReviewsQueryResult>(baseQueryKey);
      const prevActive = needsServerQuery ? queryClient.getQueryData<ReviewsQueryResult>(activeQueryKey) : undefined;
      updateCachedReviews((items) =>
        items.map((item) =>
          item.id === reviewId
            ? { ...item, ...applyOptimisticVote(item.myVote, vote, item.likeCount, item.dislikeCount) }
            : item
        )
      );
      return { prevBase, prevActive };
    },
    onSuccess: (updated) => {
      updateCachedReviews((items) =>
        items.map((item) =>
          item.id === updated.targetId
            ? {
                ...item,
                myVote: updated.myVote,
                likeCount: updated.likeCount,
                dislikeCount: updated.dislikeCount,
              }
            : item
        )
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prevBase) queryClient.setQueryData(baseQueryKey, ctx.prevBase);
      if (needsServerQuery && ctx?.prevActive) queryClient.setQueryData(activeQueryKey, ctx.prevActive);
      notify.error(err);
    },
  });

  // Bình chọn Hữu ích / Không hữu ích cho phản hồi (optimistic update 0ms)
  const voteReplyMutation = useMutation({
    mutationFn: ({ reviewId, replyId, vote }: { reviewId: string; replyId: string; vote: HelpfulVoteValue | null }) =>
      voteProductReviewReplyApi(slug, reviewId, replyId, vote),
    onMutate: async ({ reviewId, replyId, vote }) => {
      const prevBase = queryClient.getQueryData<ReviewsQueryResult>(baseQueryKey);
      const prevActive = needsServerQuery ? queryClient.getQueryData<ReviewsQueryResult>(activeQueryKey) : undefined;
      updateCachedReviews((items) =>
        items.map((item) =>
          item.id === reviewId
            ? {
                ...item,
                replies: item.replies.map((rep) =>
                  rep.id === replyId
                    ? { ...rep, ...applyOptimisticVote(rep.myVote, vote, rep.likeCount, rep.dislikeCount) }
                    : rep
                ),
              }
            : item
        )
      );
      return { prevBase, prevActive };
    },
    onSuccess: (updated, vars) => {
      updateCachedReviews((items) =>
        items.map((item) =>
          item.id === vars.reviewId
            ? {
                ...item,
                replies: item.replies.map((rep) =>
                  rep.id === updated.targetId
                    ? {
                        ...rep,
                        myVote: updated.myVote,
                        likeCount: updated.likeCount,
                        dislikeCount: updated.dislikeCount,
                      }
                    : rep
                ),
              }
            : item
        )
      );
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prevBase) queryClient.setQueryData(baseQueryKey, ctx.prevBase);
      if (needsServerQuery && ctx?.prevActive) queryClient.setQueryData(activeQueryKey, ctx.prevActive);
      notify.error(err);
    },
  });

  // Xóa đánh giá hoặc phản hồi của chính mình
  const deleteMutation = useMutation({
    mutationFn: async (target: NonNullable<typeof deleteTarget>) => {
      if (target.kind === "review") return deleteProductReviewApi(slug, target.reviewId);
      return deleteProductReviewReplyApi(slug, target.reviewId, target.replyId);
    },
    onSuccess: (res) => {
      showToast.action(notify.translateError(res.message, "PRODUCT_REVIEW_DELETED"));
      setDeleteTarget(null);
      invalidateReviews();
    },
    onError: (err) => notify.error(err),
  });

  const requireSignedIn = (): boolean => {
    if (!user) {
      setAuthDialogOpen(true);
      return false;
    }
    return true;
  };

  const handleRequestWriteReview = () => {
    if (!requireSignedIn()) return;
    setReviewDialogOpen(true);
  };

  const sortOptions = useMemo(
    () =>
      [
        { value: "newest", label: t("reviewSort.newest") },
        { value: "helpful", label: t("reviewSortHelpful") },
        { value: "highest", label: t("reviewSort.highest") },
        { value: "lowest", label: t("reviewSort.lowest") },
      ] as const,
    [t]
  );

  const handleOpenReply = (reviewId: string, authorName: string, replyToReplyId?: string) => {
    if (!requireSignedIn()) return;
    setReplyTarget({ reviewId, replyToReplyId, authorName });
    setReplyContent("");
  };

  const handleSubmitReply = (event: React.FormEvent) => {
    event.preventDefault();
    if (!replyTarget || !requireSignedIn()) return;
    const trimmed = replyContent.trim();
    if (trimmed.length < 2) {
      showToast.error(t("replyRequired"));
      return;
    }
    createReplyMutation.mutate({
      reviewId: replyTarget.reviewId,
      replyToReplyId: replyTarget.replyToReplyId,
      content: trimmed,
    });
  };

  const handleVoteReview = (review: CatalogReviewItem, vote: HelpfulVoteValue) => {
    if (!requireSignedIn()) return;
    const nextVote = review.myVote === vote ? null : vote;
    voteReviewMutation.mutate({ reviewId: review.id, vote: nextVote });
  };

  const handleVoteReply = (reviewId: string, reply: CatalogReviewReply, vote: HelpfulVoteValue) => {
    if (!requireSignedIn()) return;
    const nextVote = reply.myVote === vote ? null : vote;
    voteReplyMutation.mutate({ reviewId, replyId: reply.id, vote: nextVote });
  };

  const handleRequestEdit = () => {
    if (!requireSignedIn()) return;
    showToast.action(t("reviewEditSoon"));
  };

  const handleRequestReport = (
    target: { kind: "review"; reviewId: string } | { kind: "reply"; reviewId: string; replyId: string }
  ) => {
    if (!requireSignedIn()) return;
    setReportTarget(target);
  };

  const handleToggleStarBar = (star: number) => {
    setRatingFilter((prev) => (prev === star ? undefined : star));
    setPage(1);
  };

  const clearFilters = () => {
    setRatingFilter(undefined);
    setHasMediaOnly(false);
    setPage(1);
  };

  const filterChipClass = (active: boolean) =>
    cn(
      "cursor-pointer rounded-[3px] border px-3 py-1.5 text-[13px] leading-4 transition-colors",
      active
        ? "border-(--primary-color) bg-(--primary-color)/10 font-medium text-(--primary-ink)"
        : "border-(--border) bg-transparent text-(--text-light) hover:border-(--primary-color)/50 hover:text-(--text-main)"
    );

  return (
    <section
      id="product-reviews"
      aria-label={t("customerReviewsTitle")}
      className="mt-14 scroll-mt-32 border-t border-(--border) pt-12 sm:mt-16 sm:pt-14"
    >
      {/* Đầu mục 2 phần: Tổng quan sao bên trái + Thanh phân bố 5→1 sao bấm để lọc bên phải */}
      <div className="grid gap-6 pb-7 sm:grid-cols-[auto_minmax(0,400px)] sm:items-center sm:gap-12 lg:gap-16">
        {/* Cột trái: Tiêu đề + 5 sao lớn + `4.3 sao | 4 đánh giá` */}
        <div>
          <h2 className="font-(family-name:--font-playfair) text-2xl font-semibold text-(--text-main)">
            {t("customerReviewsTitle")}
          </h2>

          <div className="mt-3">
            <Rating style={{ maxWidth: 148 }} value={displayAverage} itemStyles={ratingStyles} readOnly />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-sm text-(--text-light)">
            <span>
              <strong className="font-semibold tabular-nums text-(--text-main)">{displayRatingText}</strong>{" "}
              {t("starsUnit")}
            </span>
            <span aria-hidden="true" className="h-3.5 w-px bg-(--border)" />
            <span>
              <strong className="font-semibold tabular-nums text-(--text-main)">{displayTotalCount}</strong>{" "}
              {t("reviewsUnit", { count: displayTotalCount })}
            </span>
          </div>

          {viewer && viewer.myPendingReviewCount > 0 ? (
            <p className="mt-2 text-xs text-(--primary-ink)">
              {t("reviewPendingNotice", { count: viewer.myPendingReviewCount })}
            </p>
          ) : null}
        </div>

        {/* Cột phải: Phân bố 5→1 sao — bấm vào từng mốc để lọc trực tiếp */}
        <div className="space-y-1" role="group" aria-label={t("reviewFilterLabel")}>
          {STAR_LEVELS.map((star) => {
            const count = summary.breakdown[String(star) as "1" | "2" | "3" | "4" | "5"] ?? 0;
            const percent = displayTotalCount > 0 ? Math.round((count / displayTotalCount) * 100) : 0;
            const isActive = ratingFilter === star;
            const isEmpty = count === 0 && !isActive;

            return (
              <button
                key={star}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleToggleStarBar(star)}
                className={cn(
                  "group/bar flex w-full cursor-pointer items-center gap-3 rounded-[3px] px-2 py-1 text-left transition-colors",
                  isActive ? "bg-(--primary-color)/[0.08]" : "hover:bg-(--bg-secondary)/60",
                  isEmpty && "opacity-55 hover:opacity-85"
                )}
              >
                {/* Số sao căn phải thẳng hàng theo mốc 5→1 */}
                <span
                  aria-label={t("starsCount", { count: star })}
                  className={cn(
                    "flex w-[74px] shrink-0 items-center justify-end gap-0.5 transition-colors",
                    isActive
                      ? "text-(--primary-ink)"
                      : "text-(--text-main)/75 group-hover/bar:text-(--primary-ink)"
                  )}
                >
                  {Array.from({ length: star }).map((_, idx) => (
                    <Star key={idx} size={12} fill="currentColor" strokeWidth={0} />
                  ))}
                </span>

                {/* Thanh tỷ lệ ngang */}
                <span className="h-[7px] flex-1 overflow-hidden rounded-full bg-(--border)/45">
                  <span
                    className={cn(
                      "block h-full rounded-full transition-[width,background-color] duration-200",
                      isActive
                        ? "bg-(--primary-color)"
                        : "bg-(--text-main)/65 group-hover/bar:bg-(--primary-color)/80"
                    )}
                    style={{ width: `${percent}%` }}
                  />
                </span>

                {/* Số lượt theo mốc sao */}
                <span
                  className={cn(
                    "w-7 shrink-0 text-right text-xs tabular-nums transition-colors",
                    isActive
                      ? "font-semibold text-(--primary-ink)"
                      : "text-(--text-light) group-hover/bar:text-(--text-main)"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Thanh điều khiển: Sắp xếp + Có ảnh / video bên trái · Nút Viết đánh giá bên phải */}
      <div className="space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <InlineSelect<ProductReviewSortOption>
              label={t("reviewSortLabel")}
              options={sortOptions}
              value={sort}
              size="sm"
              align="start"
              onValueChange={(next) => {
                setSort(next);
                setPage(1);
              }}
            />

            <span aria-hidden="true" className="h-4 w-px bg-(--border)" />

            <button
              type="button"
              aria-pressed={hasMediaOnly}
              onClick={() => {
                setHasMediaOnly((prev) => !prev);
                setPage(1);
              }}
              className={filterChipClass(hasMediaOnly)}
            >
              {t("reviewFilterMedia")} ({summary.withMediaCount})
            </button>

            {ratingFilter !== undefined ? (
              <button
                type="button"
                onClick={() => {
                  setRatingFilter(undefined);
                  setPage(1);
                }}
                className={cn(filterChipClass(true), "inline-flex items-center gap-1")}
              >
                <span>{t("starsCount", { count: ratingFilter })}</span>
                <X size={12} strokeWidth={2} />
              </button>
            ) : null}
          </div>

          <ActionButton
            variant="dialog"
            size="sm"
            icon={<PenLine size={14} strokeWidth={1.7} />}
            onClick={handleRequestWriteReview}
          >
            {t("writeReview")}
          </ActionButton>
        </div>

        {/* Danh sách đánh giá (giữ nguyên hiển thị bình luận) */}
        {displayTotalCount === 0 && !hasActiveFilters ? (
          <div className="py-8 text-center">
            <p className="font-(family-name:--font-playfair) text-base font-semibold text-(--text-main)">
              {t("noReviews")}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-(--text-light)">{t("noReviewsHint")}</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-(--text-main)">{t("reviewEmptyTitle")}</p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2.5 cursor-pointer text-[13px] font-medium text-(--primary-ink) underline-offset-4 hover:underline"
              >
                {t("reviewFilterClear")}
              </button>
            ) : null}
          </div>
        ) : (
          <ReviewList
            reviews={reviews}
            locale={locale}
            isDimmed={needsServerQuery && isFetchingFiltered && isPlaceholderData}
            isSignedIn={Boolean(user)}
            replyTarget={replyTarget}
            replyContent={replyContent}
            isSubmittingReply={createReplyMutation.isPending}
            onReplyContentChange={setReplyContent}
            onOpenReply={handleOpenReply}
            onCancelReply={() => {
              setReplyTarget(null);
              setReplyContent("");
            }}
            onSubmitReply={handleSubmitReply}
            onVoteReview={handleVoteReview}
            onVoteReply={handleVoteReply}
            onPreviewImage={setPreviewImage}
            onRequestEdit={handleRequestEdit}
            onRequestReport={handleRequestReport}
            onRequestDelete={setDeleteTarget}
          />
        )}

        {/* Phân trang (chỉ hiện khi có từ 2 trang trở lên ở chế độ phân trang server) */}
        {!hasCompleteClientDataset && meta && meta.totalPages > 1 ? (
          <div className="flex items-center justify-between pt-2 text-xs text-(--text-light)">
            <span>{t("reviewPageOf", { page: meta.page, total: meta.totalPages })}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!meta.hasPrevPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-(--border) px-2.5 py-1 text-(--text-main) transition-colors hover:border-(--primary-color) disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                {t("reviewPrevPage")}
              </button>
              <button
                type="button"
                disabled={!meta.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-(--border) px-2.5 py-1 text-(--text-main) transition-colors hover:border-(--primary-color) disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("reviewNextPage")}
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Hộp thoại viết đánh giá mới (khi đã đăng nhập) */}
      <WriteReviewDialog
        open={reviewDialogOpen}
        onOpenChange={setReviewDialogOpen}
        isPending={createReviewMutation.isPending}
        onSubmit={async (payload) => {
          await createReviewMutation.mutateAsync(payload);
        }}
      />

      {/* Hộp thoại yêu cầu đăng nhập cho khách chưa đăng nhập */}
      <AppDialog
        open={authDialogOpen}
        onOpenChange={setAuthDialogOpen}
        size="sm"
        icon={LogIn}
        title={t("reviewLoginTitle")}
        description={t("reviewLoginDescription")}
        footer={
          <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
            <ActionLink
              href="/signin"
              variant="dialog"
              size="sm"
              icon={<UserPlus size={14} strokeWidth={1.7} />}
              onClick={() => setAuthDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              {t("reviewRegisterAction")}
            </ActionLink>
            <ActionLink
              href="/login"
              variant="confirm"
              size="sm"
              icon={<LogIn size={14} strokeWidth={1.7} />}
              onClick={() => setAuthDialogOpen(false)}
              className="w-full sm:w-auto"
            >
              {t("reviewLoginAction")}
            </ActionLink>
          </div>
        }
      />

      {/* Hộp thoại phóng to ảnh thực tế từ khách hàng */}
      <AppDialog
        open={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewImage(null);
        }}
        size="lg"
        title={t("reviewImagePreview")}
      >
        {previewImage ? (
          <div className="relative mx-auto aspect-[4/5] max-h-[70vh] w-full overflow-hidden bg-(--bg-secondary)">
            <Image src={previewImage} alt="" fill unoptimized sizes="680px" className="object-contain" />
          </div>
        ) : null}
      </AppDialog>

      {/* Hộp thoại xác nhận báo cáo bình luận */}
      <AppDialog
        open={Boolean(reportTarget)}
        onOpenChange={(open) => {
          if (!open) setReportTarget(null);
        }}
        size="sm"
        tone="warning"
        icon={Flag}
        title={t("reviewReportTitle")}
        description={t("reviewReportDesc")}
        confirm={{
          label: t("reviewReportConfirm"),
          onClick: () => {
            setReportTarget(null);
            showToast.action(t("reviewReported"));
          },
        }}
      />

      {/* Hộp thoại xác nhận xóa đánh giá / phản hồi của chính mình */}
      <AppDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        size="sm"
        tone="danger"
        title={deleteTarget?.kind === "reply" ? t("replyDeleteConfirmTitle") : t("reviewDeleteConfirmTitle")}
        description={deleteTarget?.kind === "reply" ? t("replyDeleteConfirmDesc") : t("reviewDeleteConfirmDesc")}
        confirm={{
          label: t("reviewDelete"),
          loading: deleteMutation.isPending,
          onClick: async () => {
            if (deleteTarget) await deleteMutation.mutateAsync(deleteTarget);
          },
        }}
      />
    </section>
  );
}

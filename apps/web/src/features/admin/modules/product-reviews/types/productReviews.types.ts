export type ProductReviewStatus = "PENDING" | "APPROVED" | "HIDDEN" | "REJECTED";
export type ProductReviewMediaType = "IMAGE" | "VIDEO";

export interface AdminProductReviewMedia {
  id: string;
  type: ProductReviewMediaType;
  url: string;
  thumbnailUrl: string | null;
  position: number;
}

/** Phản hồi 1 cấp dưới đánh giá sản phẩm (hỗ trợ @tag trong cùng cấp, Hữu ích/Không hữu ích và kiểm duyệt riêng) */
export interface AdminProductReviewReply {
  id: string;
  reviewId: string;
  userId: string | null;
  authorName: string;
  authorEmail: string | null;
  authorAvatar: string | null;
  isShopReply: boolean;
  replyToUserId: string | null;
  replyToAuthorName: string | null;
  replyToReplyId: string | null;
  content: string;
  status: ProductReviewStatus;
  likeCount: number;
  dislikeCount: number;
  moderationNote: string | null;
  moderatedByName: string | null;
  moderatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Một đánh giá sản phẩm kèm thông tin sản phẩm, đơn hàng xác thực, media và danh sách phản hồi 1 cấp */
export interface AdminProductReview {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  productNameEn: string | null;
  productSlug: string;
  productImage: string | null;
  userId: string;
  authorName: string;
  authorEmail: string | null;
  authorAvatar: string | null;
  orderId: string | null;
  orderNumber: string | null;
  isVerifiedPurchase: boolean;
  variantLabel: string | null;
  isCustomFit: boolean;
  rating: number;
  title: string | null;
  comment: string | null;
  status: ProductReviewStatus;
  likeCount: number;
  dislikeCount: number;
  replyCount: number;
  repliedByName: string | null;
  repliedAt: string | null;
  moderatedByName: string | null;
  moderatedAt: string | null;
  moderationNote: string | null;
  media: AdminProductReviewMedia[];
  replies: AdminProductReviewReply[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductReviewsStats {
  total: number;
  pending: number;
  pendingReplies: number;
  approved: number;
  hidden: number;
  rejected: number;
  withMedia: number;
  unanswered: number;
  averageRating: number;
}

export interface ReviewBoardProduct {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  image: string | null;
}

export interface ProductReviewsBoardData {
  products: ReviewBoardProduct[];
  reviews: AdminProductReview[];
  stats: ProductReviewsStats;
}

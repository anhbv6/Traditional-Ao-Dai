import { type StoreReviewSource, type StoreReviewStatus } from "@repo/db";

/** Số đánh giá tối đa được ghim lên carousel "Khoảnh khắc ý nghĩa" ở trang chủ */
export const MAX_FEATURED_STORE_REVIEWS = 6;

export interface AdminStoreReview {
  id: string;
  source: StoreReviewSource;
  status: StoreReviewStatus;
  userId: string | null;
  orderId: string | null;
  orderNumber: string | null;
  isVerifiedPurchase: boolean;
  authorName: string;
  authorRole: string | null;
  authorRoleEn: string | null;
  authorEmail: string | null;
  rating: number;
  content: string;
  contentEn: string | null;
  photoUrl: string | null;
  isFeatured: boolean;
  featuredOrder: number;
  reply: string | null;
  repliedByName: string | null;
  repliedAt: string | null;
  createdByName: string | null;
  moderatedByName: string | null;
  moderatedAt: string | null;
  moderationNote: string | null;
  ipAddress: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoreReviewStats {
  total: number;
  pending: number;
  approved: number;
  hidden: number;
  rejected: number;
  featured: number;
  averageRating: number;
}

export interface StoreReviewsBoardData {
  reviews: AdminStoreReview[];
  stats: StoreReviewStats;
}

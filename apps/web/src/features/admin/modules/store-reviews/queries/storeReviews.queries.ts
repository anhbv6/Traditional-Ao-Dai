import { prisma } from "../../../core/server/db.server";
import { type AdminStoreReview, type StoreReviewsBoardData } from "../types/storeReviews.types";

/**
 * Đọc toàn bộ đánh giá cửa hàng chưa bị xóa mềm kèm thống kê tổng quan cho màn Admin › Đánh giá cửa hàng.
 * Thứ tự: ưu tiên chờ duyệt → đang ghim trang chủ → mới nhất.
 */
export async function getStoreReviewsBoardQuery(): Promise<StoreReviewsBoardData> {
  const rows = await prisma.storeReview.findMany({
    where: { deletedAt: null },
    include: {
      user: { select: { name: true, email: true } },
      order: { select: { orderNumber: true } },
      createdBy: { select: { name: true, email: true } },
      moderatedBy: { select: { name: true, email: true } },
      repliedBy: { select: { name: true, email: true } },
    },
    orderBy: [{ isFeatured: "desc" }, { featuredOrder: "asc" }, { createdAt: "desc" }],
  });

  const reviews: AdminStoreReview[] = rows.map((row) => ({
    id: row.id,
    source: row.source,
    status: row.status,
    userId: row.userId,
    orderId: row.orderId,
    orderNumber: row.order?.orderNumber ?? null,
    isVerifiedPurchase: row.isVerifiedPurchase,
    authorName: row.authorName,
    authorRole: row.authorRole,
    authorRoleEn: row.authorRoleEn,
    authorEmail: row.authorEmail ?? row.user?.email ?? null,
    rating: row.rating,
    content: row.content,
    contentEn: row.contentEn,
    photoUrl: row.photoUrl,
    isFeatured: row.isFeatured,
    featuredOrder: row.featuredOrder,
    reply: row.reply,
    repliedByName: row.repliedBy?.name || row.repliedBy?.email || null,
    repliedAt: row.repliedAt?.toISOString() ?? null,
    createdByName: row.createdBy?.name || row.createdBy?.email || null,
    moderatedByName: row.moderatedBy?.name || row.moderatedBy?.email || null,
    moderatedAt: row.moderatedAt?.toISOString() ?? null,
    moderationNote: row.moderationNote,
    ipAddress: row.ipAddress,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  let pending = 0;
  let approved = 0;
  let hidden = 0;
  let rejected = 0;
  let featured = 0;
  let approvedRatingSum = 0;

  for (const review of reviews) {
    if (review.status === "PENDING") pending += 1;
    else if (review.status === "APPROVED") {
      approved += 1;
      approvedRatingSum += review.rating;
    } else if (review.status === "HIDDEN") hidden += 1;
    else if (review.status === "REJECTED") rejected += 1;
    if (review.isFeatured && review.status === "APPROVED") featured += 1;
  }

  return {
    reviews,
    stats: {
      total: reviews.length,
      pending,
      approved,
      hidden,
      rejected,
      featured,
      averageRating: approved > 0 ? Math.round((approvedRatingSum / approved) * 10) / 10 : 0,
    },
  };
}

import { prisma } from "../../../core/server/db.server";
import {
  type AdminProductReview,
  type AdminProductReviewReply,
  type ProductReviewsBoardData,
} from "../types/productReviews.types";

/**
 * Đọc toàn bộ đánh giá sản phẩm chưa bị xóa mềm kèm media, phản hồi 1 cấp (chưa xóa mềm) và thống kê tổng quan.
 * Ưu tiên sắp xếp mới nhất trước.
 */
export async function getProductReviewsBoardQuery(): Promise<ProductReviewsBoardData> {
  const [products, rows] = await Promise.all([
    prisma.product.findMany({
      select: { id: true, code: true, name: true, nameEn: true, images: true },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    }),
    prisma.review.findMany({
      where: { deletedAt: null },
      include: {
        product: { select: { id: true, code: true, name: true, nameEn: true, slug: true, images: true } },
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        order: { select: { orderNumber: true } },
        repliedBy: { select: { name: true, email: true } },
        moderatedBy: { select: { name: true, email: true } },
        media: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
        replies: {
          where: { deletedAt: null },
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
            replyToUser: { select: { id: true, name: true, email: true } },
            moderatedBy: { select: { name: true, email: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const reviews: AdminProductReview[] = rows.map((row) => {
    const replies: AdminProductReviewReply[] = row.replies.map((reply) => ({
      id: reply.id,
      reviewId: reply.reviewId,
      userId: reply.userId,
      authorName: reply.user?.name || reply.user?.email || (reply.isShopReply ? "Thiên Canh" : "—"),
      authorEmail: reply.user?.email ?? null,
      authorAvatar: reply.user?.avatarUrl ?? null,
      isShopReply: reply.isShopReply,
      replyToUserId: reply.replyToUserId,
      replyToAuthorName: reply.replyToUser ? reply.replyToUser.name || reply.replyToUser.email || null : null,
      replyToReplyId: reply.replyToReplyId,
      content: reply.content,
      status: reply.status,
      likeCount: reply.likeCount,
      dislikeCount: reply.dislikeCount,
      moderationNote: reply.moderationNote,
      moderatedByName: reply.moderatedBy?.name || reply.moderatedBy?.email || null,
      moderatedAt: reply.moderatedAt?.toISOString() ?? null,
      createdAt: reply.createdAt.toISOString(),
      updatedAt: reply.updatedAt.toISOString(),
    }));

    return {
      id: row.id,
      productId: row.product.id,
      productCode: row.product.code,
      productName: row.product.name,
      productNameEn: row.product.nameEn,
      productSlug: row.product.slug,
      productImage: row.product.images[0] ?? null,
      userId: row.user.id,
      authorName: row.user.name || row.user.email || "—",
      authorEmail: row.user.email,
      authorAvatar: row.user.avatarUrl,
      orderId: row.orderId,
      orderNumber: row.order?.orderNumber ?? null,
      isVerifiedPurchase: row.isVerifiedPurchase,
      variantLabel: row.variantLabel,
      isCustomFit: row.isCustomFit,
      rating: row.rating,
      title: row.title,
      comment: row.comment,
      status: row.status,
      likeCount: row.likeCount,
      dislikeCount: row.dislikeCount,
      replyCount: row.replyCount,
      repliedByName: row.repliedBy?.name || row.repliedBy?.email || null,
      repliedAt: row.repliedAt?.toISOString() ?? null,
      moderatedByName: row.moderatedBy?.name || row.moderatedBy?.email || null,
      moderatedAt: row.moderatedAt?.toISOString() ?? null,
      moderationNote: row.moderationNote,
      media: row.media.map((item) => ({
        id: item.id,
        type: item.type,
        url: item.url,
        thumbnailUrl: item.thumbnailUrl,
        position: item.position,
      })),
      replies,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  let pending = 0;
  let pendingReplies = 0;
  let approved = 0;
  let hidden = 0;
  let rejected = 0;
  let withMedia = 0;
  let unanswered = 0;
  let approvedRatingSum = 0;

  for (const review of reviews) {
    if (review.status === "PENDING") pending += 1;
    else if (review.status === "APPROVED") {
      approved += 1;
      approvedRatingSum += review.rating;
    } else if (review.status === "HIDDEN") hidden += 1;
    else if (review.status === "REJECTED") rejected += 1;

    if (review.media.length > 0) withMedia += 1;
    const hasShopReply = review.replies.some((reply) => reply.isShopReply && reply.status === "APPROVED");
    if (review.status === "APPROVED" && !hasShopReply) unanswered += 1;
    pendingReplies += review.replies.filter((reply) => reply.status === "PENDING").length;
  }

  return {
    products: products.map(({ images, ...product }) => ({ ...product, image: images[0] ?? null })),
    reviews,
    stats: {
      total: reviews.length,
      pending,
      pendingReplies,
      approved,
      hidden,
      rejected,
      withMedia,
      unanswered,
      averageRating: approved > 0 ? Math.round((approvedRatingSum / approved) * 10) / 10 : 0,
    },
  };
}

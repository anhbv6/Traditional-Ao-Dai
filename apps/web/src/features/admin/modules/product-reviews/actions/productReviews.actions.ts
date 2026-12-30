"use server";

import { revalidatePath, updateTag } from "next/cache";
import { type z } from "zod";
import { type Prisma } from "@repo/db";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { parseActionInput } from "../../../core/server/actionInput";
import { recordAudit } from "../../../core/server/audit.server";
import { prisma } from "../../../core/server/db.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import {
  deleteProductReviewReplySchema,
  deleteProductReviewSchema,
  moderateProductReviewReplySchema,
  moderateProductReviewSchema,
  replyProductReviewSchema,
} from "../schemas/productReviews.schemas";

const ACCESS = ADMIN_MODULE_ACCESS.productReviews;

function revalidateProductReviews(invalidateCatalog = false) {
  revalidatePath("/[locale]/admin/reviews/products", "page");
  if (invalidateCatalog) {
    updateTag("catalog");
    revalidatePath("/vi/products");
    revalidatePath("/en/products");
  }
}

/** Tuần tự hóa thay đổi đánh giá cùng sản phẩm trước khi tính lại tổng điểm sao. */
async function lockProductRating(tx: Prisma.TransactionClient, productId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${productId} FOR NO KEY UPDATE`;
}

/** Tuần tự hóa thay đổi phản hồi và việc xóa đánh giá gốc. */
async function lockActiveReview(tx: Prisma.TransactionClient, reviewId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Review" WHERE "id" = ${reviewId} AND "deletedAt" IS NULL FOR NO KEY UPDATE
  `;
  return rows.length > 0;
}

/** Đồng bộ cache điểm sao trên Product (chỉ tính Review APPROVED chưa xóa mềm) */
async function syncProductRating(tx: Prisma.TransactionClient, productId: string) {
  const agg = await tx.review.aggregate({
    where: { productId, status: "APPROVED", deletedAt: null },
    _sum: { rating: true },
    _count: { rating: true },
  });
  await tx.product.update({
    where: { id: productId },
    data: { ratingSum: agg._sum.rating ?? 0, ratingCount: agg._count.rating },
  });
}

/** Đồng bộ số phản hồi 1 cấp đang hiển thị trên Review */
async function syncReviewReplyCount(tx: Prisma.TransactionClient, reviewId: string) {
  const replyCount = await tx.reviewReply.count({
    where: { reviewId, status: "APPROVED", deletedAt: null },
  });
  await tx.review.update({
    where: { id: reviewId },
    data: { replyCount },
  });
}

/**
 * Kiểm duyệt đánh giá sản phẩm (APPROVED / HIDDEN / REJECTED) kèm lý do nội bộ.
 * Tự động đồng bộ cache `Product.ratingSum` và `Product.ratingCount`.
 */
export async function moderateProductReviewAction(raw: z.input<typeof moderateProductReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(moderateProductReviewSchema, raw);
  if (!parsed.success) return parsed;
  const { reviewId, status, moderationNote } = parsed.data;

  try {
    const existing = await prisma.review.findFirst({
      where: { id: reviewId, deletedAt: null },
      select: { id: true, productId: true, status: true },
    });
    if (!existing) return { success: false as const, error: "PRODUCT_REVIEW_NOT_FOUND" };

    await prisma.$transaction(async (tx) => {
      await lockProductRating(tx, existing.productId);
      await tx.review.update({
        where: { id: existing.id, deletedAt: null },
        data: {
          status,
          moderatedById: auth.user.id,
          moderatedAt: new Date(),
          moderationNote: status === "APPROVED" ? null : moderationNote,
        },
      });
      await syncProductRating(tx, existing.productId);
    });

    const auditAction =
      status === "APPROVED"
        ? "PRODUCT_REVIEW_APPROVED"
        : status === "REJECTED"
          ? "PRODUCT_REVIEW_REJECTED"
          : "PRODUCT_REVIEW_HIDDEN";

    await recordAudit({
      actorId: auth.user.id,
      action: auditAction,
      targetType: "PRODUCT_REVIEW",
      targetId: existing.id,
      metadata: {
        productId: existing.productId,
        fromStatus: existing.status,
        toStatus: status,
        moderationNote,
      },
    });

    revalidateProductReviews(true);
    return { success: true as const, data: { id: existing.id, status } };
  } catch (error) {
    console.error("Lỗi moderateProductReviewAction:", error);
    return { success: false as const, error: "PRODUCT_REVIEW_MODERATE_FAILED" };
  }
}

/**
 * Phản hồi 1 cấp dưới đánh giá sản phẩm với tư cách Thiên Canh (`isShopReply = true`, mặc định APPROVED).
 * Hỗ trợ `@tag` tác giả đánh giá gốc hoặc một phản hồi cụ thể trong cùng cấp 1.
 */
export async function replyProductReviewAction(raw: z.input<typeof replyProductReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(replyProductReviewSchema, raw);
  if (!parsed.success) return parsed;
  const { reviewId, content, replyToReplyId } = parsed.data;

  try {
    const review = await prisma.review.findFirst({
      where: { id: reviewId, deletedAt: null },
      select: { id: true, productId: true, userId: true, status: true },
    });
    if (!review) return { success: false as const, error: "PRODUCT_REVIEW_NOT_FOUND" };
    if (review.status === "HIDDEN" || review.status === "REJECTED") {
      return { success: false as const, error: "PRODUCT_REVIEW_REPLY_FAILED" };
    }

    let resolvedReplyToUserId: string | null = review.userId;
    let resolvedReplyToReplyId: string | null = null;

    if (replyToReplyId) {
      const targetReply = await prisma.reviewReply.findFirst({
        where: { id: replyToReplyId, reviewId: review.id, deletedAt: null },
        select: { id: true, userId: true },
      });
      if (!targetReply) return { success: false as const, error: "PRODUCT_REVIEW_REPLY_NOT_FOUND" };
      resolvedReplyToUserId = targetReply.userId;
      resolvedReplyToReplyId = targetReply.id;
    }

    const now = new Date();
    const created = await prisma.$transaction(async (tx) => {
      if (!(await lockActiveReview(tx, review.id))) return null;
      const currentReview = await tx.review.findUnique({
        where: { id: review.id },
        select: { status: true },
      });
      if (!currentReview || currentReview.status === "HIDDEN" || currentReview.status === "REJECTED") return null;
      const reply = await tx.reviewReply.create({
        data: {
          reviewId: review.id,
          userId: auth.user.id,
          isShopReply: true,
          replyToUserId: resolvedReplyToUserId,
          replyToReplyId: resolvedReplyToReplyId,
          content,
          status: "APPROVED",
          moderatedById: auth.user.id,
          moderatedAt: now,
        },
        select: { id: true },
      });

      await tx.review.update({
        where: { id: review.id },
        data: { repliedById: auth.user.id, repliedAt: now },
      });
      await syncReviewReplyCount(tx, review.id);
      return reply;
    });
    if (!created) return { success: false as const, error: "PRODUCT_REVIEW_NOT_FOUND" };

    await recordAudit({
      actorId: auth.user.id,
      action: "PRODUCT_REVIEW_REPLIED",
      targetType: "PRODUCT_REVIEW_REPLY",
      targetId: created.id,
      metadata: {
        reviewId: review.id,
        productId: review.productId,
        replyToReplyId: resolvedReplyToReplyId,
        replyToUserId: resolvedReplyToUserId,
      },
    });

    revalidateProductReviews(false);
    return { success: true as const, data: { id: created.id } };
  } catch (error) {
    console.error("Lỗi replyProductReviewAction:", error);
    return { success: false as const, error: "PRODUCT_REVIEW_REPLY_FAILED" };
  }
}

/**
 * Kiểm duyệt phản hồi 1 cấp (`ReviewReply`) dưới đánh giá sản phẩm (APPROVED / HIDDEN / REJECTED).
 */
export async function moderateProductReviewReplyAction(raw: z.input<typeof moderateProductReviewReplySchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(moderateProductReviewReplySchema, raw);
  if (!parsed.success) return parsed;
  const { replyId, status, moderationNote } = parsed.data;

  try {
    const existing = await prisma.reviewReply.findFirst({
      where: { id: replyId, deletedAt: null },
      select: { id: true, reviewId: true, status: true },
    });
    if (!existing) return { success: false as const, error: "PRODUCT_REVIEW_REPLY_NOT_FOUND" };

    const updated = await prisma.$transaction(async (tx) => {
      if (!(await lockActiveReview(tx, existing.reviewId))) return false;
      await tx.reviewReply.update({
        where: { id: existing.id, deletedAt: null },
        data: {
          status,
          moderatedById: auth.user.id,
          moderatedAt: new Date(),
          moderationNote: status === "APPROVED" ? null : moderationNote,
        },
      });
      await syncReviewReplyCount(tx, existing.reviewId);
      return true;
    });
    if (!updated) return { success: false as const, error: "PRODUCT_REVIEW_REPLY_NOT_FOUND" };

    const auditAction =
      status === "APPROVED"
        ? "PRODUCT_REVIEW_REPLY_APPROVED"
        : status === "REJECTED"
          ? "PRODUCT_REVIEW_REPLY_REJECTED"
          : "PRODUCT_REVIEW_REPLY_HIDDEN";

    await recordAudit({
      actorId: auth.user.id,
      action: auditAction,
      targetType: "PRODUCT_REVIEW_REPLY",
      targetId: existing.id,
      metadata: {
        reviewId: existing.reviewId,
        fromStatus: existing.status,
        toStatus: status,
        moderationNote,
      },
    });

    revalidateProductReviews(false);
    return { success: true as const, data: { id: existing.id, status } };
  } catch (error) {
    console.error("Lỗi moderateProductReviewReplyAction:", error);
    return { success: false as const, error: "PRODUCT_REVIEW_MODERATE_FAILED" };
  }
}

/**
 * Xóa mềm đánh giá sản phẩm (kèm xóa mềm toàn bộ phản hồi con), đồng bộ lại điểm sao sản phẩm.
 */
export async function deleteProductReviewAction(raw: z.input<typeof deleteProductReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(deleteProductReviewSchema, raw);
  if (!parsed.success) return parsed;

  try {
    const existing = await prisma.review.findFirst({
      where: { id: parsed.data.reviewId, deletedAt: null },
      select: { id: true, productId: true, rating: true, status: true },
    });
    if (!existing) return { success: false as const, error: "PRODUCT_REVIEW_NOT_FOUND" };

    const now = new Date();
    const deleted = await prisma.$transaction(async (tx) => {
      await lockProductRating(tx, existing.productId);
      // Khóa luôn dòng Review để tránh race với replyProductReviewAction đang thêm phản hồi cùng lúc
      if (!(await lockActiveReview(tx, existing.id))) return false;
      await tx.review.update({
        where: { id: existing.id, deletedAt: null },
        data: { deletedAt: now, deletedById: auth.user.id, replyCount: 0 },
      });
      await tx.reviewReply.updateMany({
        where: { reviewId: existing.id, deletedAt: null },
        data: { deletedAt: now, deletedById: auth.user.id },
      });
      await syncProductRating(tx, existing.productId);
      return true;
    });
    if (!deleted) return { success: false as const, error: "PRODUCT_REVIEW_NOT_FOUND" };

    await recordAudit({
      actorId: auth.user.id,
      action: "PRODUCT_REVIEW_DELETED",
      targetType: "PRODUCT_REVIEW",
      targetId: existing.id,
      metadata: { productId: existing.productId, rating: existing.rating, status: existing.status },
    });

    revalidateProductReviews(true);
    return { success: true as const, data: { id: existing.id } };
  } catch (error) {
    console.error("Lỗi deleteProductReviewAction:", error);
    return { success: false as const, error: "PRODUCT_REVIEW_DELETE_FAILED" };
  }
}

/**
 * Xóa mềm phản hồi 1 cấp dưới đánh giá sản phẩm và đồng bộ `Review.replyCount`.
 */
export async function deleteProductReviewReplyAction(raw: z.input<typeof deleteProductReviewReplySchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(deleteProductReviewReplySchema, raw);
  if (!parsed.success) return parsed;

  try {
    const existing = await prisma.reviewReply.findFirst({
      where: { id: parsed.data.replyId, deletedAt: null },
      select: { id: true, reviewId: true, isShopReply: true },
    });
    if (!existing) return { success: false as const, error: "PRODUCT_REVIEW_REPLY_NOT_FOUND" };

    const now = new Date();
    const deleted = await prisma.$transaction(async (tx) => {
      if (!(await lockActiveReview(tx, existing.reviewId))) return false;
      await tx.reviewReply.update({
        where: { id: existing.id, deletedAt: null },
        data: { deletedAt: now, deletedById: auth.user.id },
      });
      await syncReviewReplyCount(tx, existing.reviewId);
      return true;
    });
    if (!deleted) return { success: false as const, error: "PRODUCT_REVIEW_REPLY_NOT_FOUND" };

    await recordAudit({
      actorId: auth.user.id,
      action: "PRODUCT_REVIEW_REPLY_DELETED",
      targetType: "PRODUCT_REVIEW_REPLY",
      targetId: existing.id,
      metadata: { reviewId: existing.reviewId, isShopReply: existing.isShopReply },
    });

    revalidateProductReviews(false);
    return { success: true as const, data: { id: existing.id } };
  } catch (error) {
    console.error("Lỗi deleteProductReviewReplyAction:", error);
    return { success: false as const, error: "PRODUCT_REVIEW_DELETE_FAILED" };
  }
}

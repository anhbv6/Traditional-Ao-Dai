"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { parseActionInput } from "../../../core/server/actionInput";
import { recordAudit } from "../../../core/server/audit.server";
import { prisma } from "../../../core/server/db.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import {
  createStoreReviewSchema,
  deleteStoreReviewSchema,
  moderateStoreReviewSchema,
  replyStoreReviewSchema,
  toggleFeaturedStoreReviewSchema,
  updateStoreReviewSchema,
} from "../schemas/storeReviews.schemas";
import { MAX_FEATURED_STORE_REVIEWS } from "../types/storeReviews.types";

const ACCESS = ADMIN_MODULE_ACCESS.storeReviews;

function revalidateStoreReviews(includeHome = false) {
  revalidatePath("/[locale]/admin/reviews/store", "page");
  if (includeHome) {
    revalidatePath("/[locale]", "page");
  }
}

/**
 * Tạo đánh giá cửa hàng mới do quản trị viên nhập lại từ phản hồi thật (Zalo / tại tiệm).
 * Luôn gắn `source = ADMIN_CURATED` và `createdById` từ phiên server.
 */
export async function createStoreReviewAction(raw: z.input<typeof createStoreReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(createStoreReviewSchema, raw);
  if (!parsed.success) return parsed;
  const input = parsed.data;

  const status = input.isApproved ? "APPROVED" : "PENDING";
  const isFeatured = status === "APPROVED" && input.isFeatured;

  try {
    const now = new Date();
    const created = await prisma.$transaction(async (tx) => {
      if (isFeatured) {
        // Giữ việc kiểm tra số mục và thêm mục trong cùng một lượt ghi.
        await tx.$executeRaw`LOCK TABLE "StoreReview" IN SHARE ROW EXCLUSIVE MODE`;
        const currentFeatured = await tx.storeReview.count({
          where: { deletedAt: null, status: "APPROVED", isFeatured: true },
        });
        if (currentFeatured >= MAX_FEATURED_STORE_REVIEWS) return null;
      }

      return tx.storeReview.create({
        data: {
          source: "ADMIN_CURATED",
          status,
          authorName: input.authorName,
          authorRole: input.authorRole,
          authorRoleEn: input.authorRoleEn,
          authorEmail: input.authorEmail,
          rating: input.rating,
          content: input.content,
          contentEn: input.contentEn,
          photoUrl: input.photoUrl,
          isFeatured,
          featuredOrder: input.featuredOrder,
          createdById: auth.user.id,
          moderatedById: status === "APPROVED" ? auth.user.id : null,
          moderatedAt: status === "APPROVED" ? now : null,
        },
        select: { id: true, status: true, isFeatured: true },
      });
    });
    if (!created) return { success: false as const, error: "STORE_REVIEW_FEATURED_LIMIT" };

    await recordAudit({
      actorId: auth.user.id,
      action: "STORE_REVIEW_CREATED",
      targetType: "STORE_REVIEW",
      targetId: created.id,
      metadata: {
        source: "ADMIN_CURATED",
        authorName: input.authorName,
        rating: input.rating,
        status: created.status,
        isFeatured: created.isFeatured,
      },
    });

    revalidateStoreReviews(created.isFeatured);
    return { success: true as const, data: created };
  } catch (error) {
    console.error("Lỗi createStoreReviewAction:", error);
    return { success: false as const, error: "STORE_REVIEW_CREATE_FAILED" };
  }
}

/**
 * Cập nhật thông tin hiển thị / bản dịch tiếng Anh / ảnh / thứ tự ghim của đánh giá cửa hàng.
 * Với đánh giá do KHÁCH HÀNG gửi (`source === "CUSTOMER"`): giữ nguyên tên tác giả, số sao, nội dung gốc và ảnh khách tải;
 * chỉ cho phép cập nhật bản dịch tiếng Anh (`contentEn`), vai trò hiển thị (`authorRole`/`authorRoleEn`) và thứ tự ghim.
 */
export async function updateStoreReviewAction(raw: z.input<typeof updateStoreReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(updateStoreReviewSchema, raw);
  if (!parsed.success) return parsed;
  const input = parsed.data;

  try {
    const existing = await prisma.storeReview.findFirst({
      where: { id: input.reviewId, deletedAt: null },
      select: { id: true, source: true, authorName: true, rating: true, featuredOrder: true, isFeatured: true },
    });
    if (!existing) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };

    const isCustomerReview = existing.source === "CUSTOMER";
    const { count } = await prisma.storeReview.updateMany({
      where: { id: existing.id, deletedAt: null },
      data: isCustomerReview
        ? {
            authorRole: input.authorRole,
            authorRoleEn: input.authorRoleEn,
            contentEn: input.contentEn,
            featuredOrder: input.featuredOrder,
          }
        : {
            authorName: input.authorName,
            authorRole: input.authorRole,
            authorRoleEn: input.authorRoleEn,
            rating: input.rating,
            content: input.content,
            contentEn: input.contentEn,
            photoUrl: input.photoUrl,
            featuredOrder: input.featuredOrder,
          },
    });
    if (count === 0) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };

    await recordAudit({
      actorId: auth.user.id,
      action: "STORE_REVIEW_UPDATED",
      targetType: "STORE_REVIEW",
      targetId: existing.id,
      metadata: {
        source: existing.source,
        from: { authorName: existing.authorName, rating: existing.rating, featuredOrder: existing.featuredOrder },
        to: isCustomerReview
          ? { authorName: existing.authorName, rating: existing.rating, featuredOrder: input.featuredOrder }
          : { authorName: input.authorName, rating: input.rating, featuredOrder: input.featuredOrder },
      },
    });

    revalidateStoreReviews(existing.isFeatured);
    return { success: true as const, data: { id: existing.id } };
  } catch (error) {
    console.error("Lỗi updateStoreReviewAction:", error);
    return { success: false as const, error: "STORE_REVIEW_UPDATE_FAILED" };
  }
}

/**
 * Kiểm duyệt đánh giá cửa hàng (APPROVED / HIDDEN / REJECTED).
 * Khi ẩn hoặc từ chối sẽ tự động bỏ ghim trang chủ để không hiển thị nội dung vi phạm.
 */
export async function moderateStoreReviewAction(raw: z.input<typeof moderateStoreReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(moderateStoreReviewSchema, raw);
  if (!parsed.success) return parsed;
  const input = parsed.data;

  try {
    const existing = await prisma.storeReview.findFirst({
      where: { id: input.reviewId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!existing) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };

    await prisma.storeReview.update({
      where: { id: existing.id, deletedAt: null },
      data: {
        status: input.status,
        ...(input.status === "APPROVED" ? {} : { isFeatured: false }),
        moderatedById: auth.user.id,
        moderatedAt: new Date(),
        moderationNote: input.status === "APPROVED" ? null : input.moderationNote,
      },
    });

    const auditAction =
      input.status === "APPROVED"
        ? "STORE_REVIEW_APPROVED"
        : input.status === "REJECTED"
          ? "STORE_REVIEW_REJECTED"
          : "STORE_REVIEW_HIDDEN";

    await recordAudit({
      actorId: auth.user.id,
      action: auditAction,
      targetType: "STORE_REVIEW",
      targetId: existing.id,
      metadata: {
        fromStatus: existing.status,
        toStatus: input.status,
        moderationNote: input.moderationNote,
      },
    });

    revalidateStoreReviews(true);
    return { success: true as const, data: { id: existing.id, status: input.status } };
  } catch (error) {
    console.error("Lỗi moderateStoreReviewAction:", error);
    return { success: false as const, error: "STORE_REVIEW_MODERATE_FAILED" };
  }
}

/**
 * Ghim / bỏ ghim đánh giá lên carousel "Khoảnh khắc ý nghĩa" ở trang chủ (tối đa 6 mục đã duyệt).
 */
export async function toggleFeaturedStoreReviewAction(raw: z.input<typeof toggleFeaturedStoreReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(toggleFeaturedStoreReviewSchema, raw);
  if (!parsed.success) return parsed;
  const input = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`LOCK TABLE "StoreReview" IN SHARE ROW EXCLUSIVE MODE`;
      const existing = await tx.storeReview.findFirst({
        where: { id: input.reviewId, deletedAt: null },
        select: { id: true, status: true, isFeatured: true },
      });
      if (!existing) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };

      if (input.isFeatured && existing.status !== "APPROVED") {
        return { success: false as const, error: "STORE_REVIEW_MUST_BE_APPROVED" };
      }

      if (input.isFeatured && !existing.isFeatured) {
        const currentFeatured = await tx.storeReview.count({
          where: { deletedAt: null, status: "APPROVED", isFeatured: true },
        });
        if (currentFeatured >= MAX_FEATURED_STORE_REVIEWS) {
          return { success: false as const, error: "STORE_REVIEW_FEATURED_LIMIT" };
        }
      }

      await tx.storeReview.update({
        where: { id: existing.id },
        data: { isFeatured: input.isFeatured },
      });
      return { success: true as const, data: existing };
    });
    if (!result.success) return result;
    const existing = result.data;

    await recordAudit({
      actorId: auth.user.id,
      action: "STORE_REVIEW_FEATURED_UPDATED",
      targetType: "STORE_REVIEW",
      targetId: existing.id,
      metadata: { from: existing.isFeatured, to: input.isFeatured },
    });

    revalidateStoreReviews(true);
    return { success: true as const, data: { id: existing.id, isFeatured: input.isFeatured } };
  } catch (error) {
    console.error("Lỗi toggleFeaturedStoreReviewAction:", error);
    return { success: false as const, error: "STORE_REVIEW_UPDATE_FAILED" };
  }
}

/**
 * Phản hồi đánh giá cửa hàng dưới tên tiệm Thiên Canh.
 */
export async function replyStoreReviewAction(raw: z.input<typeof replyStoreReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(replyStoreReviewSchema, raw);
  if (!parsed.success) return parsed;
  const input = parsed.data;

  try {
    const existing = await prisma.storeReview.findFirst({
      where: { id: input.reviewId, deletedAt: null },
      select: { id: true, status: true, isFeatured: true },
    });
    if (!existing) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };
    if (existing.status === "HIDDEN" || existing.status === "REJECTED") {
      return { success: false as const, error: "STORE_REVIEW_REPLY_FAILED" };
    }

    const { count } = await prisma.storeReview.updateMany({
      where: { id: existing.id, deletedAt: null, status: { notIn: ["HIDDEN", "REJECTED"] } },
      data: {
        reply: input.reply,
        repliedById: auth.user.id,
        repliedAt: new Date(),
      },
    });
    if (count === 0) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };

    await recordAudit({
      actorId: auth.user.id,
      action: "STORE_REVIEW_REPLIED",
      targetType: "STORE_REVIEW",
      targetId: existing.id,
      metadata: { replyLength: input.reply.length },
    });

    revalidateStoreReviews(existing.isFeatured);
    return { success: true as const, data: { id: existing.id } };
  } catch (error) {
    console.error("Lỗi replyStoreReviewAction:", error);
    return { success: false as const, error: "STORE_REVIEW_REPLY_FAILED" };
  }
}

/**
 * Xóa mềm đánh giá cửa hàng (giữ bản ghi để truy vết kiểm toán, tự động bỏ ghim trang chủ).
 */
export async function deleteStoreReviewAction(raw: z.input<typeof deleteStoreReviewSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const parsed = parseActionInput(deleteStoreReviewSchema, raw);
  if (!parsed.success) return parsed;

  try {
    const existing = await prisma.storeReview.findFirst({
      where: { id: parsed.data.reviewId, deletedAt: null },
      select: { id: true, authorName: true, status: true, rating: true, isFeatured: true },
    });
    if (!existing) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };

    const { count } = await prisma.storeReview.updateMany({
      where: { id: existing.id, deletedAt: null },
      data: {
        deletedAt: new Date(),
        deletedById: auth.user.id,
        isFeatured: false,
      },
    });
    if (count === 0) return { success: false as const, error: "STORE_REVIEW_NOT_FOUND" };

    await recordAudit({
      actorId: auth.user.id,
      action: "STORE_REVIEW_DELETED",
      targetType: "STORE_REVIEW",
      targetId: existing.id,
      metadata: { authorName: existing.authorName, status: existing.status, rating: existing.rating },
    });

    revalidateStoreReviews(existing.isFeatured);
    return { success: true as const, data: { id: existing.id } };
  } catch (error) {
    console.error("Lỗi deleteStoreReviewAction:", error);
    return { success: false as const, error: "STORE_REVIEW_DELETE_FAILED" };
  }
}

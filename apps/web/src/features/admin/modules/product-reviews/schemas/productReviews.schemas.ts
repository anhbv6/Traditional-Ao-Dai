import { z } from "zod";

export const PRODUCT_REVIEW_LIMITS = {
  reply: 500,
  moderationNote: 300,
} as const;

const optionalNote = z
  .string()
  .trim()
  .max(PRODUCT_REVIEW_LIMITS.moderationNote, "TEXT_TOO_LONG")
  .optional()
  .nullable()
  .transform((value) => (value ? value : null));

export const moderateProductReviewSchema = z.object({
  reviewId: z.uuid("PRODUCT_REVIEW_NOT_FOUND"),
  status: z.enum(["APPROVED", "HIDDEN", "REJECTED"]),
  moderationNote: optionalNote,
});

export const replyProductReviewSchema = z.object({
  reviewId: z.uuid("PRODUCT_REVIEW_NOT_FOUND"),
  content: z
    .string()
    .trim()
    .min(1, "PRODUCT_REVIEW_REPLY_REQUIRED")
    .max(PRODUCT_REVIEW_LIMITS.reply, "TEXT_TOO_LONG"),
  replyToReplyId: z.uuid("PRODUCT_REVIEW_REPLY_NOT_FOUND").optional().nullable(),
});

export const moderateProductReviewReplySchema = z.object({
  replyId: z.uuid("PRODUCT_REVIEW_REPLY_NOT_FOUND"),
  status: z.enum(["APPROVED", "HIDDEN", "REJECTED"]),
  moderationNote: optionalNote,
});

export const deleteProductReviewSchema = z.object({
  reviewId: z.uuid("PRODUCT_REVIEW_NOT_FOUND"),
});

export const deleteProductReviewReplySchema = z.object({
  replyId: z.uuid("PRODUCT_REVIEW_REPLY_NOT_FOUND"),
});

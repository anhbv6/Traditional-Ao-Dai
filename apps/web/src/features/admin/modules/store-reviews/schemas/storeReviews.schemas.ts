import { z } from "zod";

const uuidSchema = z.string().uuid("INVALID_ID");

const optionalShortText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "VALIDATION_ERROR")
    .optional()
    .nullable()
    .transform((value) => (value && value.length > 0 ? value : null));

/** Chỉ cho phép URL ảnh hợp lệ (https hoặc đường dẫn tương đối bắt đầu bằng /) */
const optionalPhotoUrl = z
  .string()
  .trim()
  .max(1000, "VALIDATION_ERROR")
  .optional()
  .nullable()
  .refine(
    (value) => !value || value.startsWith("https://") || value.startsWith("http://") || value.startsWith("/"),
    "INVALID_IMAGE_URL"
  )
  .transform((value) => (value && value.length > 0 ? value : null));

export const createStoreReviewSchema = z.object({
  authorName: z.string().trim().min(2, "STORE_REVIEW_AUTHOR_REQUIRED").max(80, "VALIDATION_ERROR"),
  authorRole: optionalShortText(80),
  authorRoleEn: optionalShortText(80),
  authorEmail: z
    .string()
    .trim()
    .email("INVALID_EMAIL")
    .optional()
    .or(z.literal(""))
    .nullable()
    .transform((value) => (value && value.length > 0 ? value.toLowerCase() : null)),
  rating: z.number().int().min(1, "STORE_REVIEW_RATING_INVALID").max(5, "STORE_REVIEW_RATING_INVALID"),
  content: z.string().trim().min(10, "STORE_REVIEW_CONTENT_TOO_SHORT").max(2000, "VALIDATION_ERROR"),
  contentEn: optionalShortText(2000),
  photoUrl: optionalPhotoUrl,
  isApproved: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  featuredOrder: z.number().int().min(0).max(99).default(0),
});

export const updateStoreReviewSchema = z.object({
  reviewId: uuidSchema,
  authorName: z.string().trim().min(2, "STORE_REVIEW_AUTHOR_REQUIRED").max(80, "VALIDATION_ERROR"),
  authorRole: optionalShortText(80),
  authorRoleEn: optionalShortText(80),
  rating: z.number().int().min(1, "STORE_REVIEW_RATING_INVALID").max(5, "STORE_REVIEW_RATING_INVALID"),
  content: z.string().trim().min(10, "STORE_REVIEW_CONTENT_TOO_SHORT").max(2000, "VALIDATION_ERROR"),
  contentEn: optionalShortText(2000),
  photoUrl: optionalPhotoUrl,
  featuredOrder: z.number().int().min(0).max(99).default(0),
});

export const moderateStoreReviewSchema = z.object({
  reviewId: uuidSchema,
  status: z.enum(["APPROVED", "HIDDEN", "REJECTED"]),
  moderationNote: optionalShortText(500),
});

export const toggleFeaturedStoreReviewSchema = z.object({
  reviewId: uuidSchema,
  isFeatured: z.boolean(),
});

export const replyStoreReviewSchema = z.object({
  reviewId: uuidSchema,
  reply: z.string().trim().min(2, "STORE_REVIEW_REPLY_REQUIRED").max(1500, "VALIDATION_ERROR"),
});

export const deleteStoreReviewSchema = z.object({
  reviewId: uuidSchema,
});

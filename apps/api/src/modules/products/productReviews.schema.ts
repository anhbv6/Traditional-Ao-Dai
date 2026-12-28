import { z } from 'zod'
import {
  HELPFUL_VOTE_VALUES,
  PRODUCT_REVIEW_DEFAULT_LIMIT,
  PRODUCT_REVIEW_MAX_LIMIT,
  PRODUCT_REVIEW_MAX_MEDIA,
  PRODUCT_REVIEW_SORT_OPTIONS,
  REVIEW_MEDIA_TYPES,
  type ProductReviewSortOption,
} from '@repo/shared/catalog'

const slugParam = z.string().trim().min(1, 'PRODUCT_NOT_FOUND').max(120, 'PRODUCT_NOT_FOUND')
const uuidParam = (errorKey: string) => z.string().uuid(errorKey)

const optionalBoolean = z.preprocess((raw) => {
  if (raw === undefined || raw === null || raw === '') return undefined
  if (typeof raw === 'boolean') return raw
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase()
    if (normalized === '') return undefined
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false
  }
  return raw
}, z.boolean({ message: 'INVALID_BOOLEAN_PARAM' }).optional())

const optionalInt = (min: number, max: number, errorKey: string) =>
  z.preprocess((raw) => {
    if (raw === undefined || raw === null || raw === '') return undefined
    if (typeof raw === 'number') return raw
    if (typeof raw === 'string') {
      const trimmed = raw.trim()
      if (trimmed === '') return undefined
      if (!/^-?\d+$/.test(trimmed)) return Number.NaN
      return Number(trimmed)
    }
    return Number.NaN
  }, z.number({ message: errorKey }).int(errorKey).min(min, errorKey).max(max, errorKey).optional())

const optionalReviewSort = z.preprocess((raw) => {
  if (raw === undefined || raw === null || raw === '') return undefined
  return typeof raw === 'string' ? raw.trim() : raw
}, z.enum(PRODUCT_REVIEW_SORT_OPTIONS, { message: 'INVALID_REVIEW_SORT' }).optional())

const safeHttpsUrl = z
  .string()
  .trim()
  .url('INVALID_MEDIA_URL')
  .refine((url) => url.startsWith('https://'), 'INVALID_MEDIA_URL')
  .max(500, 'INVALID_MEDIA_URL')

/**
 * @openapi
 * components:
 *   schemas:
 *     CatalogReviewMedia:
 *       type: object
 *       required: [id, type, url, thumbnailUrl]
 *       properties:
 *         id: { type: string, format: uuid }
 *         type: { type: string, enum: [IMAGE, VIDEO] }
 *         url: { type: string }
 *         thumbnailUrl: { type: string, nullable: true }
 *     CatalogReviewReply:
 *       type: object
 *       required: [id, author, authorAvatar, isShopReply, content, replyToAuthor, replyToReplyId, likeCount, dislikeCount, myVote, isMine, createdAt]
 *       properties:
 *         id: { type: string, format: uuid }
 *         author: { type: string, nullable: true }
 *         authorAvatar: { type: string, nullable: true }
 *         isShopReply: { type: boolean }
 *         content: { type: string }
 *         replyToAuthor: { type: string, nullable: true }
 *         replyToReplyId: { type: string, format: uuid, nullable: true }
 *         likeCount: { type: integer }
 *         dislikeCount: { type: integer }
 *         myVote: { type: string, enum: [LIKE, DISLIKE], nullable: true }
 *         isMine: { type: boolean }
 *         createdAt: { type: string, format: date-time }
 *     CatalogReviewItem:
 *       type: object
 *       required: [id, author, authorAvatar, rating, title, content, variant, isCustomFit, verified, status, likeCount, dislikeCount, replyCount, myVote, isMine, createdAt, media, replies]
 *       properties:
 *         id: { type: string, format: uuid }
 *         author: { type: string, nullable: true }
 *         authorAvatar: { type: string, nullable: true }
 *         rating: { type: integer, minimum: 1, maximum: 5 }
 *         title: { type: string, nullable: true }
 *         content: { type: string, nullable: true }
 *         variant: { type: string, nullable: true }
 *         isCustomFit: { type: boolean }
 *         verified: { type: boolean }
 *         status: { type: string, enum: [PENDING, APPROVED] }
 *         likeCount: { type: integer }
 *         dislikeCount: { type: integer }
 *         replyCount: { type: integer }
 *         myVote: { type: string, enum: [LIKE, DISLIKE], nullable: true }
 *         isMine: { type: boolean }
 *         createdAt: { type: string, format: date-time }
 *         media:
 *           type: array
 *           items: { $ref: '#/components/schemas/CatalogReviewMedia' }
 *         replies:
 *           type: array
 *           items: { $ref: '#/components/schemas/CatalogReviewReply' }
 *     CatalogReviewSummary:
 *       type: object
 *       required: [average, totalCount, withMediaCount, verifiedCount, breakdown]
 *       properties:
 *         average: { type: number, example: 4.7 }
 *         totalCount: { type: integer, example: 12 }
 *         withMediaCount: { type: integer, example: 4 }
 *         verifiedCount: { type: integer, example: 10 }
 *         breakdown:
 *           type: object
 *           properties:
 *             '1': { type: integer }
 *             '2': { type: integer }
 *             '3': { type: integer }
 *             '4': { type: integer }
 *             '5': { type: integer }
 *     CatalogReviewViewer:
 *       type: object
 *       required: [isAuthenticated, canReview, myPendingReviewCount, eligibleOrderItems]
 *       properties:
 *         isAuthenticated: { type: boolean }
 *         canReview: { type: boolean }
 *         myPendingReviewCount: { type: integer }
 *         eligibleOrderItems:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               orderItemId: { type: string, format: uuid }
 *               orderCode: { type: string }
 *               variantLabel: { type: string, nullable: true }
 *               isCustomFit: { type: boolean }
 *               deliveredAt: { type: string, format: date-time }
 *     PublicProductReviewsResponse:
 *       allOf:
 *         - $ref: '#/components/schemas/ApiSuccess'
 *         - type: object
 *           properties:
 *             data:
 *               type: object
 *               required: [summary, reviews, viewer]
 *               properties:
 *                 summary: { $ref: '#/components/schemas/CatalogReviewSummary' }
 *                 reviews:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/CatalogReviewItem' }
 *                 viewer: { $ref: '#/components/schemas/CatalogReviewViewer' }
 *             meta: { $ref: '#/components/schemas/CatalogPaginationMeta' }
 *     CreateProductReviewRequest:
 *       type: object
 *       required: [rating, comment]
 *       properties:
 *         rating: { type: integer, minimum: 1, maximum: 5, example: 5 }
 *         title: { type: string, maxLength: 140, example: "Lụa mềm rủ, lên phom rất gọn" }
 *         comment: { type: string, minLength: 5, maxLength: 2000, example: "Áo may kỹ, vải mát tay và đúng màu như ảnh." }
 *         orderItemId: { type: string, format: uuid }
 *         media:
 *           type: array
 *           maxItems: 5
 *           items:
 *             type: object
 *             required: [url]
 *             properties:
 *               type: { type: string, enum: [IMAGE, VIDEO], default: IMAGE }
 *               url: { type: string, format: uri }
 *               thumbnailUrl: { type: string, format: uri }
 *     CreateProductReviewReplyRequest:
 *       type: object
 *       required: [content]
 *       properties:
 *         content: { type: string, minLength: 2, maxLength: 1000, example: "Cảm ơn bạn đã chia sẻ thông tin rất hữu ích!" }
 *         replyToReplyId: { type: string, format: uuid }
 *     ProductReviewVoteRequest:
 *       type: object
 *       required: [vote]
 *       properties:
 *         vote: { type: string, enum: [LIKE, DISLIKE], nullable: true, example: LIKE }
 *     ProductReviewVoteResponse:
 *       allOf:
 *         - $ref: '#/components/schemas/ApiSuccess'
 *         - type: object
 *           properties:
 *             data:
 *               type: object
 *               required: [targetId, myVote, likeCount, dislikeCount]
 *               properties:
 *                 targetId: { type: string, format: uuid }
 *                 myVote: { type: string, enum: [LIKE, DISLIKE], nullable: true }
 *                 likeCount: { type: integer }
 *                 dislikeCount: { type: integer }
 */

export const listProductReviewsSchema = z.object({
  params: z.object({ slug: slugParam }),
  query: z.object({
    page: optionalInt(1, 10_000, 'INVALID_PAGE'),
    limit: optionalInt(1, PRODUCT_REVIEW_MAX_LIMIT, 'INVALID_LIMIT'),
    rating: optionalInt(1, 5, 'REVIEW_RATING_INVALID'),
    hasMedia: optionalBoolean,
    verifiedOnly: optionalBoolean,
    sort: optionalReviewSort,
  }),
})

export const createProductReviewSchema = z.object({
  params: z.object({ slug: slugParam }),
  body: z.object({
    rating: z.number({ message: 'REVIEW_RATING_INVALID' }).int('REVIEW_RATING_INVALID').min(1, 'REVIEW_RATING_INVALID').max(5, 'REVIEW_RATING_INVALID'),
    title: z
      .string()
      .trim()
      .max(140, 'REVIEW_TITLE_TOO_LONG')
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    comment: z
      .string({ message: 'REVIEW_COMMENT_REQUIRED' })
      .trim()
      .min(5, 'REVIEW_COMMENT_TOO_SHORT')
      .max(2000, 'REVIEW_COMMENT_TOO_LONG'),
    orderItemId: z.string().uuid('ORDER_ITEM_NOT_FOUND').optional(),
    media: z
      .array(
        z.object({
          type: z.enum(REVIEW_MEDIA_TYPES).default('IMAGE'),
          url: safeHttpsUrl,
          thumbnailUrl: safeHttpsUrl.optional(),
        })
      )
      .max(PRODUCT_REVIEW_MAX_MEDIA, 'REVIEW_MEDIA_TOO_MANY')
      .optional(),
  }),
})

export const productReviewParamsSchema = z.object({
  params: z.object({
    slug: slugParam,
    reviewId: uuidParam('PRODUCT_REVIEW_NOT_FOUND'),
  }),
})

export const voteProductReviewSchema = z.object({
  params: z.object({
    slug: slugParam,
    reviewId: uuidParam('PRODUCT_REVIEW_NOT_FOUND'),
  }),
  body: z.object({
    vote: z.enum(HELPFUL_VOTE_VALUES, { message: 'INVALID_VOTE_VALUE' }).nullable(),
  }),
})

export const createProductReviewReplySchema = z.object({
  params: z.object({
    slug: slugParam,
    reviewId: uuidParam('PRODUCT_REVIEW_NOT_FOUND'),
  }),
  body: z.object({
    content: z
      .string({ message: 'PRODUCT_REVIEW_REPLY_REQUIRED' })
      .trim()
      .min(2, 'REVIEW_REPLY_TOO_SHORT')
      .max(1000, 'REVIEW_REPLY_TOO_LONG'),
    replyToReplyId: z.string().uuid('PRODUCT_REVIEW_REPLY_NOT_FOUND').optional(),
  }),
})

export const productReviewReplyParamsSchema = z.object({
  params: z.object({
    slug: slugParam,
    reviewId: uuidParam('PRODUCT_REVIEW_NOT_FOUND'),
    replyId: uuidParam('PRODUCT_REVIEW_REPLY_NOT_FOUND'),
  }),
})

export const voteProductReviewReplySchema = z.object({
  params: z.object({
    slug: slugParam,
    reviewId: uuidParam('PRODUCT_REVIEW_NOT_FOUND'),
    replyId: uuidParam('PRODUCT_REVIEW_REPLY_NOT_FOUND'),
  }),
  body: z.object({
    vote: z.enum(HELPFUL_VOTE_VALUES, { message: 'INVALID_VOTE_VALUE' }).nullable(),
  }),
})

export interface ListProductReviewsInput {
  page: number
  limit: number
  rating?: number
  hasMedia?: boolean
  verifiedOnly?: boolean
  sort: ProductReviewSortOption
}

export function normalizeReviewListQuery(
  raw: z.infer<typeof listProductReviewsSchema>['query']
): ListProductReviewsInput {
  return {
    page: raw.page ?? 1,
    limit: raw.limit ?? PRODUCT_REVIEW_DEFAULT_LIMIT,
    rating: raw.rating,
    hasMedia: raw.hasMedia,
    verifiedOnly: raw.verifiedOnly,
    sort: raw.sort ?? 'newest',
  }
}

export type CreateProductReviewInput = z.infer<typeof createProductReviewSchema>['body']
export type CreateProductReviewReplyInput = z.infer<typeof createProductReviewReplySchema>['body']
export type VoteProductReviewInput = z.infer<typeof voteProductReviewSchema>['body']

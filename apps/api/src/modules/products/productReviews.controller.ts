import { type NextFunction, type Response } from 'express'
import { sendSuccess } from '../../core/http/response'
import { type AuthenticatedRequest } from '../../core/middlewares/authGuard'
import {
  normalizeReviewListQuery,
  type CreateProductReviewInput,
  type CreateProductReviewReplyInput,
  type VoteProductReviewInput,
} from './productReviews.schema'
import {
  createPublicProductReview,
  createPublicProductReviewReply,
  deleteOwnProductReview,
  deleteOwnProductReviewReply,
  getPublicProductReviews,
  votePublicProductReview,
  votePublicProductReviewReply,
} from './productReviews.service'

function extractTrace(req: AuthenticatedRequest) {
  return {
    ipAddress: req.ip || null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  }
}

/** Danh sách đánh giá & bình luận phản hồi công khai của sản phẩm */
export async function listProductReviews(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const query = normalizeReviewListQuery(req.query as Record<string, never>)
    const { data, meta } = await getPublicProductReviews(req.params.slug, query, req.user?.userId)
    return sendSuccess(res, { message: 'PRODUCT_REVIEWS_FOUND', data, meta })
  } catch (error) {
    return next(error)
  }
}

/** Khách hàng gửi đánh giá sản phẩm (mặc định PENDING chờ duyệt) */
export async function createProductReview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const body = req.body as CreateProductReviewInput
    const data = await createPublicProductReview(req.params.slug, req.user!.userId, body, extractTrace(req))
    return sendSuccess(res, { statusCode: 201, message: 'PRODUCT_REVIEW_CREATED', data })
  } catch (error) {
    return next(error)
  }
}

/** Khách hàng tự xóa đánh giá của chính mình */
export async function deleteProductReview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = await deleteOwnProductReview(req.params.slug, req.params.reviewId, req.user!.userId)
    return sendSuccess(res, { message: 'PRODUCT_REVIEW_DELETED', data })
  } catch (error) {
    return next(error)
  }
}

/** Bình chọn Hữu ích / Không hữu ích (hoặc bỏ chọn) cho đánh giá sản phẩm */
export async function voteProductReview(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const body = req.body as VoteProductReviewInput
    const data = await votePublicProductReview(req.params.slug, req.params.reviewId, req.user!.userId, body)
    return sendSuccess(res, { message: 'PRODUCT_REVIEW_VOTE_UPDATED', data })
  } catch (error) {
    return next(error)
  }
}

/** Khách hàng gửi phản hồi 1 cấp dưới một đánh giá đã duyệt */
export async function createProductReviewReply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const body = req.body as CreateProductReviewReplyInput
    const data = await createPublicProductReviewReply(
      req.params.slug,
      req.params.reviewId,
      req.user!.userId,
      body,
      extractTrace(req)
    )
    return sendSuccess(res, { statusCode: 201, message: 'PRODUCT_REVIEW_REPLY_CREATED', data })
  } catch (error) {
    return next(error)
  }
}

/** Khách hàng tự xóa phản hồi của chính mình */
export async function deleteProductReviewReply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = await deleteOwnProductReviewReply(
      req.params.slug,
      req.params.reviewId,
      req.params.replyId,
      req.user!.userId
    )
    return sendSuccess(res, { message: 'PRODUCT_REVIEW_REPLY_DELETED', data })
  } catch (error) {
    return next(error)
  }
}

/** Bình chọn Hữu ích / Không hữu ích (hoặc bỏ chọn) cho một phản hồi dưới đánh giá */
export async function voteProductReviewReply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const body = req.body as VoteProductReviewInput
    const data = await votePublicProductReviewReply(
      req.params.slug,
      req.params.reviewId,
      req.params.replyId,
      req.user!.userId,
      body
    )
    return sendSuccess(res, { message: 'PRODUCT_REVIEW_REPLY_VOTE_UPDATED', data })
  } catch (error) {
    return next(error)
  }
}

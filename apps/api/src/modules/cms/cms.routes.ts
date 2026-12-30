import { Router } from 'express'
import * as controller from './cms.controller'
import { validate } from '../../core/middlewares/validate'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { optionalAuth, requireAuth } from '../../core/middlewares/authGuard'
import {
  articleBySlugSchema,
  articleCommentDeleteSchema,
  articleCommentVoteSchema,
  articleFeedbackSchema,
  createArticleCommentSchema,
  faqsQuerySchema,
  legalBySlugSchema,
  localeQuerySchema,
} from './cms.schema'

const router = Router()

/**
 * @openapi
 * /api/cms/faqs:
 *   get:
 *     summary: Danh sách câu hỏi thường gặp công khai
 *     tags: [CMS]
 *     parameters:
 *       - in: query
 *         name: locale
 *         schema: { type: string, enum: [vi, en], default: vi }
 *       - in: query
 *         name: featured
 *         schema: { type: boolean }
 *         description: Lọc chỉ lấy câu hỏi được ghim nổi bật khi đặt `true`
 *     responses:
 *       200:
 *         description: FAQS_FOUND
 *       400:
 *         description: VALIDATION_ERROR
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.get('/faqs', validate(faqsQuerySchema), rateLimit({ name: 'cms-faqs-ip', max: 120, windowSec: 60 }), controller.listFaqs)

/**
 * @openapi
 * /api/cms/articles:
 *   get:
 *     summary: Danh sách bài viết đã đăng
 *     tags: [CMS]
 *     parameters:
 *       - in: query
 *         name: locale
 *         schema: { type: string, enum: [vi, en], default: vi }
 *     responses:
 *       200:
 *         description: ARTICLES_FOUND
 *       400:
 *         description: VALIDATION_ERROR
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.get('/articles', validate(localeQuerySchema), rateLimit({ name: 'cms-articles-ip', max: 120, windowSec: 60 }), controller.listArticles)

/**
 * @openapi
 * /api/cms/articles/{slug}:
 *   get:
 *     summary: Chi tiết bài viết đã đăng theo slug
 *     tags: [CMS]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: locale
 *         schema: { type: string, enum: [vi, en], default: vi }
 *     responses:
 *       200:
 *         description: ARTICLE_FOUND
 *       400:
 *         description: VALIDATION_ERROR
 *       404:
 *         description: ARTICLE_NOT_FOUND
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.get('/articles/:slug', validate(articleBySlugSchema), rateLimit({ name: 'cms-article-ip', max: 120, windowSec: 60 }), optionalAuth, controller.getArticle)

/**
 * @openapi
 * /api/cms/articles/{slug}/feedback:
 *   put:
 *     summary: Gửi đánh giá Hữu ích / Chưa hữu ích và chấm sao cho bài viết
 *     tags: [CMS]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: ARTICLE_FEEDBACK_SAVED }
 *       400: { description: VALIDATION_ERROR }
 *       401: { description: AUTHENTICATION_REQUIRED }
 *       404: { description: ARTICLE_NOT_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.put(
  '/articles/:slug/feedback',
  validate(articleFeedbackSchema),
  rateLimit({ name: 'cms-article-feedback-ip', max: 30, windowSec: 60 }),
  requireAuth,
  controller.upsertArticleFeedback
)

/**
 * @openapi
 * /api/cms/articles/{slug}/comments:
 *   post:
 *     summary: Gửi bình luận hoặc phản hồi 1 cấp cho bài viết (mặc định PENDING chờ duyệt)
 *     tags: [CMS]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201: { description: ARTICLE_COMMENT_CREATED }
 *       400: { description: VALIDATION_ERROR, ARTICLE_COMMENT_CONTENT_REQUIRED, ARTICLE_COMMENT_CONTENT_TOO_LONG, ARTICLE_COMMENT_REPLY_NESTED }
 *       401: { description: AUTHENTICATION_REQUIRED }
 *       404: { description: ARTICLE_NOT_FOUND, ARTICLE_COMMENT_NOT_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.post(
  '/articles/:slug/comments',
  validate(createArticleCommentSchema),
  rateLimit({ name: 'cms-article-comment-ip', max: 10, windowSec: 600 }),
  requireAuth,
  controller.createArticleComment
)

/**
 * @openapi
 * /api/cms/articles/{slug}/comments/{commentId}/vote:
 *   put:
 *     summary: Bình chọn Hữu ích / Không hữu ích (hoặc gỡ) cho bình luận bài viết
 *     tags: [CMS]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: ARTICLE_COMMENT_VOTED }
 *       401: { description: AUTHENTICATION_REQUIRED }
 *       404: { description: ARTICLE_NOT_FOUND, ARTICLE_COMMENT_NOT_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.put(
  '/articles/:slug/comments/:commentId/vote',
  validate(articleCommentVoteSchema),
  rateLimit({ name: 'cms-article-comment-vote-ip', max: 60, windowSec: 60 }),
  requireAuth,
  controller.voteArticleComment
)

/**
 * @openapi
 * /api/cms/articles/{slug}/comments/{commentId}:
 *   delete:
 *     summary: Tự xóa mềm bình luận / phản hồi của chính mình
 *     tags: [CMS]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: ARTICLE_COMMENT_DELETED }
 *       401: { description: AUTHENTICATION_REQUIRED }
 *       404: { description: ARTICLE_NOT_FOUND, ARTICLE_COMMENT_NOT_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.delete(
  '/articles/:slug/comments/:commentId',
  validate(articleCommentDeleteSchema),
  rateLimit({ name: 'cms-article-comment-delete-ip', max: 20, windowSec: 600 }),
  requireAuth,
  controller.deleteArticleComment
)

/**
 * @openapi
 * /api/cms/settings:
 *   get:
 *     summary: Cấu hình chung và giao diện cửa hàng
 *     tags: [CMS]
 *     responses:
 *       200:
 *         description: STOREFRONT_SETTINGS_FOUND
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     siteVersion:
 *                       type: integer
 *                       description: 0 khi cửa hàng chưa lưu cấu hình
 *                     shippingPaymentVersion: { type: integer }
 *                     shippingPayment:
 *                       type: object
 *                       properties:
 *                         pickup: { type: object }
 *                         delivery: { type: object }
 *                         payment: { type: object }
 *                     site:
 *                       type: object
 *                       properties:
 *                         brand: { type: object }
 *                         about: { type: object }
 *                         theme:
 *                           type: object
 *                           properties:
 *                             seasonTheme:
 *                               type: string
 *                               enum: [DEFAULT, SPRING, SUMMER, AUTUMN, WINTER]
 *                             activeSeason:
 *                               type: string
 *                               enum: [DEFAULT, SPRING, SUMMER, AUTUMN, WINTER, TET, CHRISTMAS]
 *                             seasonEvent:
 *                               type: object
 *                               nullable: true
 *                               description: Sự kiện của mùa đã chọn, gồm trạng thái theo lịch và nội dung banner.
 *                               properties:
 *                                 kind: { type: string, enum: [TET, CHRISTMAS] }
 *                                 enabled: { type: boolean }
 *                                 active: { type: boolean }
 *                                 startDate: { type: string }
 *                                 endDate: { type: string }
 *                                 badgeVi: { type: string }
 *                                 badgeEn: { type: string }
 *                                 bannerVi: { type: string }
 *                                 bannerEn: { type: string }
 *                                 bannerLink: { type: string }
 *                         social: { type: object }
 *                         seo: { type: object }
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.get('/settings', rateLimit({ name: 'cms-settings-ip', max: 120, windowSec: 60 }), controller.getSettings)

/**
 * @openapi
 * /api/cms/store-reviews:
 *   get:
 *     summary: Đánh giá cửa hàng đã duyệt và được ghim
 *     tags: [CMS]
 *     responses:
 *       200: { description: STORE_REVIEWS_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.get('/store-reviews', rateLimit({ name: 'cms-store-reviews', max: 120, windowSec: 60 }), controller.listStoreReviews)

/**
 * @openapi
 * /api/cms/legal/{slug}:
 *   get:
 *     summary: Văn bản pháp lý công khai (Điều khoản sử dụng / Chính sách bảo mật)
 *     tags: [CMS]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string, enum: [terms, privacy] }
 *       - in: query
 *         name: locale
 *         schema: { type: string, enum: [vi, en], default: vi }
 *     responses:
 *       200: { description: LEGAL_DOCUMENT_FOUND }
 *       400: { description: VALIDATION_ERROR }
 *       404: { description: LEGAL_DOCUMENT_NOT_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.get(
  '/legal/:slug',
  validate(legalBySlugSchema),
  rateLimit({ name: 'cms-legal-ip', max: 120, windowSec: 60 }),
  controller.getLegalDocument
)

export default router

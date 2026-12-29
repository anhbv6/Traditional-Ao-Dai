import { Router } from 'express'
import * as controller from './cms.controller'
import { validate } from '../../core/middlewares/validate'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { articleBySlugSchema, localeQuerySchema } from './cms.schema'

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
 *     responses:
 *       200:
 *         description: FAQS_FOUND
 *       400:
 *         description: VALIDATION_ERROR
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.get('/faqs', validate(localeQuerySchema), rateLimit({ name: 'cms-faqs-ip', max: 120, windowSec: 60 }), controller.listFaqs)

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
router.get('/articles/:slug', validate(articleBySlugSchema), rateLimit({ name: 'cms-article-ip', max: 120, windowSec: 60 }), controller.getArticle)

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

export default router

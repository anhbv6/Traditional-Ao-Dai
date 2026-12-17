import { Router } from 'express'
import { validate } from '../../core/middlewares/validate'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { productSlugSchema } from './products.schema'
import { listProducts, getProduct } from './products.controller'

const router = Router()

/**
 * @openapi
 * /api/products:
 *   get:
 *     summary: Danh mục sản phẩm, bộ sưu tập và ưu đãi công khai
 *     tags: [Products]
 *     responses:
 *       200: { description: CATALOG_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.get('/', rateLimit({ name: 'public-catalog', max: 120, windowSec: 60 }), listProducts)

/**
 * @openapi
 * /api/products/{slug}:
 *   get:
 *     summary: Chi tiết, biến thể, bảng size và đánh giá sản phẩm công khai
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: PRODUCT_FOUND }
 *       400: { description: VALIDATION_ERROR }
 *       404: { description: PRODUCT_NOT_FOUND }
 *       429: { description: TOO_MANY_REQUESTS }
 */
router.get(
  '/:slug',
  validate(productSlugSchema),
  rateLimit({ name: 'public-product', max: 120, windowSec: 60 }),
  getProduct
)

export default router

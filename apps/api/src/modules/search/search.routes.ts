import { Router } from 'express'
import { validate } from '../../core/middlewares/validate'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { headerSearchSchema, trackSearchSchema } from './search.schema'
import { searchHeader, trackSearch } from './search.controller'

const router = Router()

/**
 * @openapi
 * /api/search:
 *   get:
 *     summary: Tìm kiếm toàn cục & gợi ý thông minh trên Header
 *     description: |
 *       - Khi `q` rỗng hoặc < 2 ký tự (`mode = "discovery"`): trả từ khóa phổ biến thật (Redis xu hướng 7 ngày
 *         suy giảm theo thời gian + tín hiệu thực từ danh mục/BST/chất liệu) và 4 sản phẩm gợi ý theo thuật toán lai
 *         (doanh số logarit + đánh giá Bayesian + độ mới + SaleEvent + tương đồng sở thích từ `context`/`recent`).
 *       - Khi `q` >= 2 ký tự (`mode = "search"`): tìm đa thực thể không dấu (Sản phẩm, Danh mục, Bộ sưu tập,
 *         Chất liệu vải, Bài viết) kèm nhận diện ý định (`ORDER_TRACKING`, `BESPOKE_CUSTOM`).
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string, maxLength: 120 }
 *       - in: query
 *         name: locale
 *         schema: { type: string, enum: [vi, en], default: vi }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 12, default: 6 }
 *       - in: query
 *         name: recent
 *         schema: { type: string }
 *         description: Tối đa 6 từ khóa tìm gần đây (ngăn cách dấu phẩy) để cá nhân hóa gợi ý
 *       - in: query
 *         name: context
 *         schema: { type: string }
 *         description: Tối đa 10 slug sản phẩm trong yêu thích / giỏ hàng để cá nhân hóa gợi ý
 *       - in: query
 *         name: exclude
 *         schema: { type: string }
 *         description: Tối đa 10 slug sản phẩm đang có trong giỏ để tránh gợi ý trùng
 *     responses:
 *       200:
 *         description: SEARCH_RESULTS_FOUND
 *       400:
 *         description: VALIDATION_ERROR (`SEARCH_QUERY_TOO_LONG`, `INVALID_LIMIT`)
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.get(
  '/',
  validate(headerSearchSchema),
  rateLimit({ name: 'header-search-ip', max: 180, windowSec: 60 }),
  searchHeader
)

/**
 * @openapi
 * /api/search/track:
 *   post:
 *     summary: Ghi nhận từ khóa tìm kiếm đã xác nhận vào bảng xu hướng Redis (chống trùng theo IP 5 phút)
 *     tags: [Search]
 *     responses:
 *       200:
 *         description: SEARCH_TRACKED
 *       400:
 *         description: VALIDATION_ERROR
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.post(
  '/track',
  validate(trackSearchSchema),
  rateLimit({ name: 'header-search-track-ip', max: 60, windowSec: 60 }),
  trackSearch
)

export default router

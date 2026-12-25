import { Router } from 'express'
import { validate } from '../../core/middlewares/validate'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { listProductsQuerySchema, productFiltersQuerySchema, productSlugSchema } from './products.schema'
import { listProducts, listProductFilters, getProduct } from './products.controller'

const router = Router()

/**
 * @openapi
 * /api/products:
 *   get:
 *     summary: Danh sách sản phẩm công khai (tìm kiếm, lọc đa chiều, sắp xếp, phân trang & bộ lọc động)
 *     description: |
 *       Trả về danh sách sản phẩm đang công khai kèm giá thực tế sau khuyến mãi (`SaleEvent`), thông tin bộ sưu tập,
 *       ưu đãi nổi bật, bộ lọc động (`filters`) và thông tin phân trang (`meta`).
 *
 *       **Quy tắc nghiệp vụ đáng chú ý:**
 *       - Các tham số danh sách (`category`, `group`, `collection`, `saleMode`, `purchaseType`, `color`, `material`, `size`, `attribute`)
 *         chấp nhận cả dạng ngăn cách dấu phẩy (`?color=DO-DO,TRANG-SUA`) lẫn lặp tham số (`?color=DO-DO&color=TRANG-SUA`).
 *       - Lọc `category` theo slug danh mục cha sẽ tự động bao gồm toàn bộ danh mục con đang hoạt động bên dưới.
 *       - Lọc `attribute` áp dụng **OR** trong cùng một nhóm thuộc tính và **AND** giữa các nhóm thuộc tính khác nhau.
 *       - Lọc `minPrice` / `maxPrice` tính trên giá sau khuyến mãi của biến thể rẻ nhất còn hàng.
 *       - Khi lọc theo đúng 1 `collection` và không truyền `sort`, danh sách tự động sắp xếp theo cấu hình bộ sưu tập
 *         (sản phẩm nổi bật → thứ tự thủ công → tự đẩy hết hàng xuống cuối nếu bật `autoPushOosToBottom`).
 *       - Khi có `q` và không truyền `sort`, mặc định sắp xếp theo độ liên quan (`relevance`), tìm không phân biệt dấu tiếng Việt.
 *     tags: [Products]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string, maxLength: 120 }
 *         description: Từ khóa tìm kiếm (không phân biệt dấu, khớp tên VI/EN, mã SP, danh mục, chất liệu, màu, đặc tính, mô tả)
 *         example: ao dai lua
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *         description: Lọc theo slug danh mục (nhiều giá trị cách nhau bởi dấu phẩy; chọn danh mục cha tự gồm các danh mục con)
 *         example: ao-dai
 *       - in: query
 *         name: group
 *         schema: { type: string }
 *         description: Lọc theo nhóm hàng (`AO_DAI`, `PANTS`, `ACCESSORY`, `FOOTWEAR`, `MATERIAL`), hỗ trợ nhiều giá trị cách nhau bởi dấu phẩy
 *         example: AO_DAI
 *       - in: query
 *         name: collection
 *         schema: { type: string }
 *         description: Lọc theo slug bộ sưu tập đang mở bán (hỗ trợ nhiều giá trị cách nhau bởi dấu phẩy)
 *         example: tet-2026
 *       - in: query
 *         name: saleMode
 *         schema: { type: string }
 *         description: Lọc theo hình thức bán (`SINGLE`, `SET`, `CUSTOM`), hỗ trợ nhiều giá trị
 *         example: SINGLE,SET
 *       - in: query
 *         name: purchaseType
 *         schema: { type: string }
 *         description: Lọc theo hình thức mua (`ready` = may sẵn/theo bộ, `custom` = nhận may đo và chất liệu còn khả dụng)
 *         example: custom
 *       - in: query
 *         name: color
 *         schema: { type: string }
 *         description: Lọc theo mã màu, họ màu (`RED`, `PINK`...) hoặc tên màu VI/EN (không phân biệt hoa thường/dấu)
 *         example: DO-DO
 *       - in: query
 *         name: material
 *         schema: { type: string }
 *         description: Lọc theo mã chất liệu hoặc tên chất liệu VI/EN
 *         example: VL-000001
 *       - in: query
 *         name: size
 *         schema: { type: string }
 *         description: Lọc theo kích thước (`S`, `M`, `L`, `XL`, `FREE_SIZE`, `CUSTOM`)
 *         example: S,M
 *       - in: query
 *         name: attribute
 *         schema: { type: string }
 *         description: Lọc theo mã đặc tính thiết kế (OR trong cùng nhóm, AND giữa các nhóm)
 *         example: CO-TRU,TAY-DAI
 *       - in: query
 *         name: minPrice
 *         schema: { type: integer, minimum: 0 }
 *         description: Giá tối thiểu sau khuyến mãi (VND)
 *         example: 1000000
 *       - in: query
 *         name: maxPrice
 *         schema: { type: integer, minimum: 0 }
 *         description: Giá tối đa sau khuyến mãi (VND), phải >= minPrice
 *         example: 3500000
 *       - in: query
 *         name: onSale
 *         schema: { type: boolean }
 *         description: Chỉ lấy sản phẩm đang giảm giá (`true`/`1`) hoặc không giảm giá (`false`/`0`). Chấp nhận alias `sale`.
 *       - in: query
 *         name: sale
 *         schema: { type: boolean }
 *         description: Alias tương thích ngược của `onSale` (VD `?sale=1`)
 *       - in: query
 *         name: featured
 *         schema: { type: boolean }
 *         description: Lọc sản phẩm nổi bật (`true`/`false`)
 *       - in: query
 *         name: inStock
 *         schema: { type: boolean }
 *         description: Lọc sản phẩm còn khả dụng để mua/đặt may (`true`) hay tạm hết (`false`)
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [newest, bestSeller, priceAsc, priceDesc, rating, featured, relevance, collection]
 *         description: Kiểu sắp xếp (mặc định `relevance` khi có `q`, `collection` khi lọc 1 bộ sưu tập, ngược lại `newest`)
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *         description: Trang hiện tại (bắt đầu từ 1)
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 24 }
 *         description: Số sản phẩm mỗi trang (tối đa 100)
 *       - in: query
 *         name: includeFilters
 *         schema: { type: boolean, default: true }
 *         description: Truyền `false` để bỏ khối `data.filters` khi gọi nhẹ (phân trang tiếp theo, gợi ý tìm kiếm nhanh)
 *     responses:
 *       200:
 *         description: CATALOG_FOUND — Danh sách sản phẩm công khai kèm phân trang và bộ lọc động
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PublicCatalogResponse'
 *       400:
 *         description: VALIDATION_ERROR — Tham số lọc / phân trang không hợp lệ (`PRICE_RANGE_INVALID`, `INVALID_SORT_OPTION`, `INVALID_PAGE`, `INVALID_LIMIT`, `INVALID_BOOLEAN_PARAM`, `INVALID_SALE_MODE`, `INVALID_PURCHASE_TYPE`, `INVALID_PRODUCT_GROUP`, `FILTER_ITEMS_TOO_MANY`, `SEARCH_QUERY_TOO_LONG`)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 *       429:
 *         description: TOO_MANY_REQUESTS — Vượt giới hạn 120 lượt / 60 giây
 */
router.get(
  '/',
  validate(listProductsQuerySchema),
  rateLimit({ name: 'public-catalog', max: 120, windowSec: 60 }),
  listProducts
)

/**
 * @openapi
 * /api/products/filters:
 *   get:
 *     summary: Lấy cây danh mục cha/con và toàn bộ dữ liệu bộ lọc động của sản phẩm
 *     description: |
 *       Trả về cây danh mục công khai (cha → con theo thứ tự `position`), bộ sưu tập đang hoạt động, bảng màu,
 *       chất liệu, dải kích thước, các nhóm thuộc tính thiết kế có bật `showInFilter`, thống kê hình thức mua/bán,
 *       khoảng giá thực tế sau khuyến mãi (`priceRange`) và sự kiện sale hiện hành.
 *
 *       **Mở rộng theo ngữ cảnh:**
 *       - Không truyền tham số: trả cây danh mục và bộ lọc cho toàn bộ cửa hàng.
 *       - Truyền `category`, `group`, `collection`, `onSale` hoặc `inStock`: vẫn giữ đầy đủ cây `categories` để chuyển
 *         danh mục, đồng thời thu hẹp các bộ lọc chi tiết (`colors`, `materials`, `sizes`, `attributes`, `priceRange`...)
 *         đúng theo phạm vi đang xem.
 *       - Truyền `includeEmpty=true` (dùng cho mega-menu / điều hướng): bao gồm cả danh mục đang kích hoạt dù chưa có
 *         sản phẩm (`count = 0`).
 *     tags: [Products]
 *     parameters:
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *         description: Thu hẹp bộ lọc chi tiết theo slug danh mục (hỗ trợ nhiều giá trị cách nhau bởi dấu phẩy; chọn cha gồm cả con)
 *         example: ao-dai
 *       - in: query
 *         name: group
 *         schema: { type: string }
 *         description: Thu hẹp bộ lọc chi tiết theo nhóm hàng (`AO_DAI`, `PANTS`, `ACCESSORY`, `FOOTWEAR`, `MATERIAL`)
 *         example: AO_DAI
 *       - in: query
 *         name: collection
 *         schema: { type: string }
 *         description: Thu hẹp bộ lọc chi tiết theo slug bộ sưu tập
 *         example: tet-2026
 *       - in: query
 *         name: onSale
 *         schema: { type: boolean }
 *         description: Chỉ tính bộ lọc trên các sản phẩm đang giảm giá (`true`/`1`). Chấp nhận alias `sale`.
 *       - in: query
 *         name: sale
 *         schema: { type: boolean }
 *         description: Alias tương thích ngược của `onSale`
 *       - in: query
 *         name: inStock
 *         schema: { type: boolean }
 *         description: Chỉ tính bộ lọc trên các sản phẩm còn khả dụng (`true`)
 *       - in: query
 *         name: includeEmpty
 *         schema: { type: boolean, default: false }
 *         description: Khi `true`, giữ cả danh mục công khai đang chưa có sản phẩm (`count = 0`) để dựng menu điều hướng
 *     responses:
 *       200:
 *         description: PRODUCT_FILTERS_FOUND — Cây danh mục và dữ liệu bộ lọc động
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PublicProductFiltersResponse'
 *       400:
 *         description: VALIDATION_ERROR — Tham số lọc không hợp lệ (`INVALID_PRODUCT_GROUP`, `INVALID_BOOLEAN_PARAM`, `FILTER_ITEMS_TOO_MANY`)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 *       429:
 *         description: TOO_MANY_REQUESTS — Vượt giới hạn 120 lượt / 60 giây
 */
router.get(
  '/filters',
  validate(productFiltersQuerySchema),
  rateLimit({ name: 'public-product-filters', max: 120, windowSec: 60 }),
  listProductFilters
)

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

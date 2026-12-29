import { type NextFunction, type Request, type Response } from 'express'
import { sendSuccess } from '../../core/http/response'
import { type ListProductsQuery, type ProductFiltersQuery } from './products.schema'
import { getPublicCatalog, getPublicProduct, getPublicProductFilters } from './products.service'

/** Lấy danh sách sản phẩm công khai có tìm kiếm, lọc đa chiều, sắp xếp, phân trang và bộ lọc động */
export async function listProducts(req: Request, res: Response, next: NextFunction) {
  try {
    const query = req.query as unknown as ListProductsQuery
    const { data, meta } = await getPublicCatalog(query)
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120')
    return sendSuccess(res, { message: 'CATALOG_FOUND', data, meta })
  } catch (error) {
    return next(error)
  }
}

/** Lấy cây danh mục cha/con và toàn bộ dữ liệu bộ lọc động của cửa hàng */
export async function listProductFilters(req: Request, res: Response, next: NextFunction) {
  try {
    const query = req.query as unknown as ProductFiltersQuery
    const data = await getPublicProductFilters(query)
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
    return sendSuccess(res, { message: 'PRODUCT_FILTERS_FOUND', data })
  } catch (error) {
    return next(error)
  }
}

/** Lấy chi tiết sản phẩm công khai theo slug */
export async function getProduct(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getPublicProduct(req.params.slug)
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120')
    return sendSuccess(res, { message: 'PRODUCT_FOUND', data })
  } catch (error) {
    return next(error)
  }
}

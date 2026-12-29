import { type NextFunction, type Request, type Response } from 'express'
import { sendSuccess } from '../../core/http/response'
import { type HeaderSearchQuery, type TrackSearchBody } from './search.schema'
import { executeHeaderSearch, recordSearchTrend } from './search.service'

/** Tìm kiếm toàn cục + hệ gợi ý cho Header Storefront */
export async function searchHeader(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.query as unknown as HeaderSearchQuery
    const clientIp = req.ip || 'unknown'
    const data = await executeHeaderSearch(query, clientIp)

    // Không cho CDN/proxy cache chung khi response đã cá nhân hóa theo lịch sử / wishlist / giỏ hàng
    const hasPersonalContext = query.recent.length > 0 || query.context.length > 0 || query.exclude.length > 0
    res.setHeader(
      'Cache-Control',
      hasPersonalContext ? 'private, no-store' : 'public, s-maxage=30, stale-while-revalidate=120'
    )
    return sendSuccess(res, { data, message: 'SEARCH_RESULTS_FOUND' })
  } catch (error) {
    return next(error)
  }
}

/** Ghi nhận từ khóa khách đã xác nhận chọn (bấm Enter hoặc chọn gợi ý) để nuôi bảng xu hướng Redis */
export async function trackSearch(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { q, locale } = req.body as TrackSearchBody
    const clientIp = req.ip || 'unknown'
    await recordSearchTrend(q, locale, clientIp)
    return sendSuccess(res, { data: { tracked: true }, message: 'SEARCH_TRACKED' })
  } catch (error) {
    return next(error)
  }
}

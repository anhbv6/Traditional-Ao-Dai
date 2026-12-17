import { type Request, type Response, type NextFunction } from 'express'
import * as service from './cms.service'
import { sendSuccess } from '../../core/http/response'
import { type ArticleBySlugParams, type LocaleQuery } from './cms.schema'

export async function listFaqs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { locale } = req.query as unknown as LocaleQuery
    const data = await service.listPublicFaqs(locale)
    return sendSuccess(res, { data, message: 'FAQS_FOUND' })
  } catch (error) {
    return next(error)
  }
}

export async function listArticles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { locale } = req.query as unknown as LocaleQuery
    const data = await service.listPublicArticles(locale)
    return sendSuccess(res, { data, message: 'ARTICLES_FOUND' })
  } catch (error) {
    return next(error)
  }
}

export async function getArticle(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { slug } = req.params as unknown as ArticleBySlugParams
    const { locale } = req.query as unknown as LocaleQuery
    const data = await service.getPublicArticleBySlug(slug, locale)
    return sendSuccess(res, { data, message: 'ARTICLE_FOUND' })
  } catch (error) {
    return next(error)
  }
}

export async function getSettings(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await service.getPublicStorefrontSettings()
    return sendSuccess(res, { data, message: 'STOREFRONT_SETTINGS_FOUND' })
  } catch (error) {
    return next(error)
  }
}

export async function listStoreReviews(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    return sendSuccess(res, { data: await service.listPublicStoreReviews(), message: 'STORE_REVIEWS_FOUND' })
  } catch (error) {
    return next(error)
  }
}

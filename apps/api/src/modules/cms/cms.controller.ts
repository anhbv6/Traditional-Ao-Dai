import { type Request, type Response, type NextFunction } from 'express'
import * as service from './cms.service'
import { sendSuccess } from '../../core/http/response'
import { AppError } from '../../core/http/AppError'
import { type AuthenticatedRequest } from '../../core/middlewares/authGuard'
import { type ArticleBySlugParams, type FaqsQuery, type LegalBySlugParams, type LocaleQuery } from './cms.schema'

function requireUserId(req: AuthenticatedRequest): string {
  if (!req.user) throw new AppError(401, 'AUTHENTICATION_REQUIRED')
  return req.user.userId
}

export async function listFaqs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { locale, featured } = req.query as unknown as FaqsQuery
    const data = await service.listPublicFaqs(locale, featured)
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

export async function getArticle(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { slug } = req.params as unknown as ArticleBySlugParams
    const { locale } = req.query as unknown as LocaleQuery
    const data = await service.getPublicArticleBySlug(slug, locale, req.user?.userId)
    return sendSuccess(res, { data, message: 'ARTICLE_FOUND' })
  } catch (error) {
    return next(error)
  }
}

export async function upsertArticleFeedback(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const slug = String(req.params.slug)
    const data = await service.upsertArticleFeedback(slug, requireUserId(req), req.body)
    return sendSuccess(res, { data, message: 'ARTICLE_FEEDBACK_SAVED' })
  } catch (error) {
    return next(error)
  }
}

export async function createArticleComment(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const slug = String(req.params.slug)
    const data = await service.createArticleComment(slug, requireUserId(req), req.body, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent') ?? undefined,
    })
    return sendSuccess(res, { data, message: 'ARTICLE_COMMENT_CREATED', statusCode: 201 })
  } catch (error) {
    return next(error)
  }
}

export async function voteArticleComment(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const slug = String(req.params.slug)
    const commentId = String(req.params.commentId)
    const data = await service.voteArticleComment(slug, commentId, requireUserId(req), req.body)
    return sendSuccess(res, { data, message: 'ARTICLE_COMMENT_VOTED' })
  } catch (error) {
    return next(error)
  }
}

export async function deleteArticleComment(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const slug = String(req.params.slug)
    const commentId = String(req.params.commentId)
    const data = await service.deleteOwnArticleComment(slug, commentId, requireUserId(req))
    return sendSuccess(res, { data, message: 'ARTICLE_COMMENT_DELETED' })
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

export async function getLegalDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { slug } = req.params as unknown as LegalBySlugParams
    const { locale } = req.query as unknown as LocaleQuery
    const data = await service.getPublicLegalDocument(slug, locale)
    return sendSuccess(res, { data, message: 'LEGAL_DOCUMENT_FOUND' })
  } catch (error) {
    return next(error)
  }
}

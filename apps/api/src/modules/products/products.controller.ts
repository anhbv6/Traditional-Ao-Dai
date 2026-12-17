import { type NextFunction, type Request, type Response } from 'express'
import { sendSuccess } from '../../core/http/response'
import { getPublicCatalog, getPublicProduct } from './products.service'

export async function listProducts(_req: Request, res: Response, next: NextFunction) {
  try {
    return sendSuccess(res, { message: 'CATALOG_FOUND', data: await getPublicCatalog() })
  } catch (error) {
    return next(error)
  }
}

export async function getProduct(req: Request, res: Response, next: NextFunction) {
  try {
    return sendSuccess(res, { message: 'PRODUCT_FOUND', data: await getPublicProduct(req.params.slug) })
  } catch (error) {
    return next(error)
  }
}

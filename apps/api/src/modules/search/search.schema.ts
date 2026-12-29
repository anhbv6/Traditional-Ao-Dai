import { z } from 'zod'
import { LOCALES } from '@repo/shared'
import {
  SEARCH_DEFAULT_PRODUCT_LIMIT,
  SEARCH_MAX_LENGTH,
  SEARCH_MAX_PRODUCT_LIMIT,
  SEARCH_MIN_LENGTH,
} from '@repo/shared/search'

const parseCsvList = (maxItems: number, maxLen: number) =>
  z
    .string()
    .optional()
    .transform((raw) => {
      if (!raw) return []
      return [
        ...new Set(
          raw
            .split(',')
            .map((item) => item.trim().slice(0, maxLen))
            .filter(Boolean)
        ),
      ].slice(0, maxItems)
    })

export const headerSearchSchema = z.object({
  query: z.object({
    q: z
      .string()
      .transform((val) => val.trim())
      .refine((val) => val.length <= SEARCH_MAX_LENGTH, 'SEARCH_QUERY_TOO_LONG')
      .optional()
      .default(''),
    locale: z.enum(LOCALES).default('vi'),
    limit: z.coerce
      .number()
      .int('INVALID_LIMIT')
      .min(1, 'INVALID_LIMIT')
      .max(SEARCH_MAX_PRODUCT_LIMIT, 'INVALID_LIMIT')
      .default(SEARCH_DEFAULT_PRODUCT_LIMIT),
    /** Các từ khóa tìm kiếm gần đây của khách để tăng điểm gợi ý sản phẩm */
    recent: parseCsvList(6, 60),
    /** Slug sản phẩm khách đã thích / bỏ giỏ để cá nhân hóa gợi ý */
    context: parseCsvList(10, 120),
    /** Slug sản phẩm đang nằm trong giỏ để tránh gợi ý trùng */
    exclude: parseCsvList(10, 120),
  }),
})

export const trackSearchSchema = z.object({
  body: z.object({
    q: z
      .string()
      .trim()
      .min(SEARCH_MIN_LENGTH, 'VALIDATION_ERROR')
      .max(SEARCH_MAX_LENGTH, 'SEARCH_QUERY_TOO_LONG'),
    locale: z.enum(LOCALES).default('vi'),
  }),
})

export type HeaderSearchQuery = z.infer<typeof headerSearchSchema>['query']
export type TrackSearchBody = z.infer<typeof trackSearchSchema>['body']

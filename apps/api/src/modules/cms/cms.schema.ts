import { z } from 'zod'
import { LOCALES } from '@repo/shared'

export const localeQuerySchema = z.object({
  query: z.object({
    locale: z.enum(LOCALES).default('vi'),
  }),
})

export const articleBySlugSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, 'ARTICLE_NOT_FOUND').max(200),
  }),
  query: z.object({
    locale: z.enum(LOCALES).default('vi'),
  }),
})

export type LocaleQuery = z.infer<typeof localeQuerySchema>['query']
export type ArticleBySlugParams = z.infer<typeof articleBySlugSchema>['params']

import { z } from 'zod'
import { LOCALES } from '@repo/shared'
import { LEGAL_DOCUMENT_SLUGS } from '@repo/shared/legal'

const slugParam = z.string().trim().min(1, 'ARTICLE_NOT_FOUND').max(200)

export const localeQuerySchema = z.object({
  query: z.object({
    locale: z.enum(LOCALES).default('vi'),
  }),
})

export const faqsQuerySchema = z.object({
  query: z.object({
    locale: z.enum(LOCALES).default('vi'),
    featured: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === 'true')),
  }),
})

export const articleBySlugSchema = z.object({
  params: z.object({
    slug: slugParam,
  }),
  query: z.object({
    locale: z.enum(LOCALES).default('vi'),
  }),
})

export const legalBySlugSchema = z.object({
  params: z.object({
    slug: z.enum(LEGAL_DOCUMENT_SLUGS, 'LEGAL_DOCUMENT_NOT_FOUND'),
  }),
  query: z.object({
    locale: z.enum(LOCALES).default('vi'),
  }),
})

export const articleFeedbackSchema = z.object({
  params: z.object({
    slug: slugParam,
  }),
  body: z
    .object({
      vote: z.enum(['LIKE', 'DISLIKE']).nullable().optional(),
      rating: z.number().int().min(1).max(5).nullable().optional(),
    })
    .refine((value) => value.vote !== undefined || value.rating !== undefined, {
      message: 'VALIDATION_ERROR',
    }),
})

export const createArticleCommentSchema = z.object({
  params: z.object({
    slug: slugParam,
  }),
  body: z.object({
    content: z
      .string()
      .trim()
      .min(2, 'ARTICLE_COMMENT_CONTENT_TOO_SHORT')
      .max(500, 'ARTICLE_COMMENT_CONTENT_TOO_LONG'),
    parentId: z.string().uuid('ARTICLE_COMMENT_NOT_FOUND').optional(),
    replyToCommentId: z.string().uuid('ARTICLE_COMMENT_NOT_FOUND').optional(),
  }),
})

export const articleCommentVoteSchema = z.object({
  params: z.object({
    slug: slugParam,
    commentId: z.string().uuid('ARTICLE_COMMENT_NOT_FOUND'),
  }),
  body: z.object({
    vote: z.enum(['LIKE', 'DISLIKE']).nullable(),
  }),
})

export const articleCommentDeleteSchema = z.object({
  params: z.object({
    slug: slugParam,
    commentId: z.string().uuid('ARTICLE_COMMENT_NOT_FOUND'),
  }),
})

export type LocaleQuery = z.infer<typeof localeQuerySchema>['query']
export type FaqsQuery = z.infer<typeof faqsQuerySchema>['query']
export type ArticleBySlugParams = z.infer<typeof articleBySlugSchema>['params']
export type LegalBySlugParams = z.infer<typeof legalBySlugSchema>['params']
export type ArticleFeedbackBody = z.infer<typeof articleFeedbackSchema>['body']
export type CreateArticleCommentBody = z.infer<typeof createArticleCommentSchema>['body']
export type ArticleCommentVoteBody = z.infer<typeof articleCommentVoteSchema>['body']

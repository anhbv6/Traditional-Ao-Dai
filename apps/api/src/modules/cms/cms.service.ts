import { prisma, type Prisma } from '@repo/db'
import { pickLocalized, type Locale } from '@repo/shared'
import { type PublicStoreReview } from '@repo/shared/catalog'
import { type LegalDocumentSlug, type PublicLegalDocument } from '@repo/shared/legal'
import { toPublicStorefrontSettings } from '@repo/shared/storefront-settings'
import { AppError } from '../../core/http/AppError'
import { loadShippingPolicy, publicShippingPayment } from '../../core/utils/shippingPolicy'
import {
  type ArticleCommentVoteBody,
  type ArticleFeedbackBody,
  type CreateArticleCommentBody,
} from './cms.schema'

/** Ước lượng phút đọc từ số từ của thân bài (200 từ/phút, tối thiểu 1 phút) */
function estimateReadMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/** Kiểm tra bài viết đã đăng và chuyên mục (nếu có) không bị ẩn */
async function findPublicArticleOrThrow(slug: string) {
  const article = await prisma.article.findFirst({
    where: { slug, isPublished: true },
    select: { id: true, slug: true, category: true },
  })
  if (!article) throw new AppError(404, 'ARTICLE_NOT_FOUND')
  if (article.category) {
    const cat = await prisma.articleCategory.findUnique({
      where: { code: article.category },
      select: { isActive: true },
    })
    if (cat?.isActive === false) throw new AppError(404, 'ARTICLE_NOT_FOUND')
  }
  return article
}

type RatingBreakdown = Record<'1' | '2' | '3' | '4' | '5', number>

async function readRatingBreakdown(client: Pick<typeof prisma, 'articleFeedback'>, articleId: string): Promise<RatingBreakdown> {
  const rows = await client.articleFeedback.groupBy({
    by: ['rating'],
    where: { articleId, rating: { not: null } },
    _count: { rating: true },
  })
  const breakdown: RatingBreakdown = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 }
  for (const row of rows) {
    if (row.rating && row.rating >= 1 && row.rating <= 5) {
      breakdown[String(row.rating) as keyof RatingBreakdown] = row._count.rating
    }
  }
  return breakdown
}

/** Đồng bộ lại số lượng bình luận hiển thị (APPROVED, chưa xóa mềm) của bài viết */
async function syncArticleCommentCount(tx: Prisma.TransactionClient, articleId: string) {
  const commentCount = await tx.articleComment.count({
    where: {
      articleId,
      status: 'APPROVED',
      deletedAt: null,
      OR: [{ parentId: null }, { parent: { status: 'APPROVED', deletedAt: null } }],
    },
  })
  await tx.article.update({ where: { id: articleId }, data: { commentCount } })
  return commentCount
}

/** Danh sách FAQ đang hiển thị cùng chủ đề (công khai cho storefront, bỏ chủ đề rỗng và giữ đúng thứ tự chủ đề) */
export async function listPublicFaqs(locale: Locale, featured?: boolean) {
  const [topics, faqs] = await Promise.all([
    prisma.faqTopic.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      select: { code: true, name: true, nameEn: true },
    }),
    prisma.faq.findMany({
      where: {
        isActive: true,
        category: { not: null },
        ...(featured !== undefined ? { isFeatured: featured } : {}),
      },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        category: true,
        question: true,
        questionEn: true,
        answer: true,
        answerEn: true,
        isFeatured: true,
      },
    }),
  ])

  const topicOrder = new Map(topics.map((topic, index) => [topic.code, index]))
  const validItems = faqs
    .filter((faq): faq is typeof faq & { category: string } => Boolean(faq.category && topicOrder.has(faq.category)))
    .sort((a, b) => (topicOrder.get(a.category) ?? 0) - (topicOrder.get(b.category) ?? 0))

  const activeTopicCodes = new Set(validItems.map((faq) => faq.category))

  return {
    topics: topics
      .filter((topic) => activeTopicCodes.has(topic.code))
      .map((topic) => ({
        code: topic.code,
        label: pickLocalized(topic, 'name', locale) ?? topic.name,
      })),
    items: validItems.map((faq) => ({
      id: faq.id,
      category: faq.category,
      question: pickLocalized(faq, 'question', locale) ?? faq.question,
      answer: pickLocalized(faq, 'answer', locale) ?? faq.answer,
      isFeatured: faq.isFeatured,
    })),
  }
}

/** Danh sách bài viết đã đăng cho trang Tin tức (ưu tiên bài nổi bật trước, sau đó mới nhất) */
export async function listPublicArticles(locale: Locale) {
  const [articles, categories] = await Promise.all([
    prisma.article.findMany({
      where: { isPublished: true },
      orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }, { updatedAt: 'desc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        titleEn: true,
        excerpt: true,
        excerptEn: true,
        content: true,
        contentEn: true,
        thumbnail: true,
        category: true,
        isFeatured: true,
        publishedAt: true,
        updatedAt: true,
        author: { select: { name: true } },
      },
    }),
    prisma.articleCategory.findMany({
      select: { code: true, name: true, nameEn: true, isActive: true },
    }),
  ])

  const catMap = new Map(categories.map((c) => [c.code, c]))

  return articles
    .filter((article) => !article.category || catMap.get(article.category)?.isActive !== false)
    .map((article) => {
      const cat = article.category ? catMap.get(article.category) : null
      const body = pickLocalized(article, 'content', locale) ?? article.content
      return {
        id: article.id,
        slug: article.slug,
        isFeatured: article.isFeatured,
        title: {
          vi: article.title,
          en: article.titleEn || article.title,
        },
        description: {
          vi: article.excerpt || '',
          en: article.excerptEn || article.excerpt || '',
        },
        categoryCode: article.category || '',
        category: {
          vi: cat?.name || article.category || '',
          en: cat?.nameEn || cat?.name || article.category || '',
        },
        imageSrc: article.thumbnail || '/images/placeholder.jpg',
        date: (article.publishedAt ?? article.updatedAt).toISOString(),
        readMinutes: estimateReadMinutes(body),
        authorName: article.author?.name || 'Thiên Canh',
      }
    })
}

/** Chi tiết một bài viết đã đăng theo slug (kèm thống kê đánh giá, bình luận và trạng thái của người xem nếu đã đăng nhập) */
export async function getPublicArticleBySlug(slug: string, locale: Locale, viewerUserId?: string) {
  const commentVisibility: Prisma.ArticleCommentWhereInput = viewerUserId
    ? { deletedAt: null, OR: [{ status: 'APPROVED' }, { userId: viewerUserId, status: 'PENDING' }] }
    : { deletedAt: null, status: 'APPROVED' }

  const article = await prisma.article.findFirst({
    where: { slug, isPublished: true },
    select: {
      id: true,
      slug: true,
      isFeatured: true,
      title: true,
      titleEn: true,
      excerpt: true,
      excerptEn: true,
      content: true,
      contentEn: true,
      thumbnail: true,
      category: true,
      likeCount: true,
      dislikeCount: true,
      ratingSum: true,
      ratingCount: true,
      commentCount: true,
      publishedAt: true,
      updatedAt: true,
      author: { select: { name: true } },
      comments: {
        where: { parentId: null, ...commentVisibility },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          userId: true,
          content: true,
          status: true,
          likeCount: true,
          dislikeCount: true,
          createdAt: true,
          user: { select: { name: true, avatarUrl: true } },
          replies: {
            where: commentVisibility,
            orderBy: { createdAt: 'asc' },
            take: 20,
            select: {
              id: true,
              userId: true,
              content: true,
              status: true,
              likeCount: true,
              dislikeCount: true,
              createdAt: true,
              isAuthorReply: true,
              replyToCommentId: true,
              user: { select: { name: true, avatarUrl: true } },
              replyToUser: { select: { name: true } },
            },
          },
        },
      },
    },
  })
  if (!article) throw new AppError(404, 'ARTICLE_NOT_FOUND')

  const cat = article.category
    ? await prisma.articleCategory.findUnique({
        where: { code: article.category },
        select: { name: true, nameEn: true, isActive: true },
      })
    : null
  if (cat?.isActive === false) throw new AppError(404, 'ARTICLE_NOT_FOUND')

  // Phân bố sao 5→1 và trạng thái người xem (nếu đã đăng nhập)
  let viewerVote: 'LIKE' | 'DISLIKE' | null = null
  let viewerRating: number | null = null
  const viewerCommentVotes: Record<string, 'LIKE' | 'DISLIKE'> = {}

  const visibleCommentIds = article.comments.flatMap((c) => [c.id, ...c.replies.map((r) => r.id)])
  const [ratingBreakdown, feedback, likes] = await Promise.all([
    readRatingBreakdown(prisma, article.id),
    viewerUserId
      ? prisma.articleFeedback.findUnique({
          where: { articleId_userId: { articleId: article.id, userId: viewerUserId } },
          select: { vote: true, rating: true },
        })
      : Promise.resolve(null),
    viewerUserId && visibleCommentIds.length > 0
      ? prisma.articleCommentLike.findMany({
          where: { userId: viewerUserId, commentId: { in: visibleCommentIds } },
          select: { commentId: true, vote: true },
        })
      : Promise.resolve([]),
  ])

  viewerVote = feedback?.vote ?? null
  viewerRating = feedback?.rating ?? null
  for (const item of likes) viewerCommentVotes[item.commentId] = item.vote

  const myPendingCommentCount = viewerUserId
    ? article.comments.reduce(
        (sum, c) =>
          sum +
          (c.userId === viewerUserId && c.status === 'PENDING' ? 1 : 0) +
          c.replies.filter((r) => r.userId === viewerUserId && r.status === 'PENDING').length,
        0
      )
    : 0

  // Map ID bình luận của tiệm (isAuthorReply) để @mention hiển thị "Thiên Canh" thay vì tên tài khoản quản trị
  const shopReplyIds = new Set(
    article.comments.flatMap((c) => c.replies.filter((r) => r.isAuthorReply).map((r) => r.id))
  )

  const body = pickLocalized(article, 'content', locale) ?? article.content
  return {
    id: article.id,
    slug: article.slug,
    isFeatured: article.isFeatured,
    title: {
      vi: article.title,
      en: article.titleEn || article.title,
    },
    description: {
      vi: article.excerpt || '',
      en: article.excerptEn || article.excerpt || '',
    },
    content: body,
    categoryCode: article.category || '',
    category: {
      vi: cat?.name || article.category || '',
      en: cat?.nameEn || cat?.name || article.category || '',
    },
    imageSrc: article.thumbnail || '/images/placeholder.jpg',
    date: (article.publishedAt ?? article.updatedAt).toISOString(),
    readMinutes: estimateReadMinutes(body),
    authorName: article.author?.name || 'Thiên Canh',
    stats: {
      likeCount: article.likeCount,
      dislikeCount: article.dislikeCount,
      ratingSum: article.ratingSum,
      ratingCount: article.ratingCount,
      ratingBreakdown,
      commentCount: article.commentCount,
    },
    viewer: {
      vote: viewerVote,
      rating: viewerRating,
      commentVotes: viewerCommentVotes,
      myPendingCommentCount,
    },
    comments: article.comments.map((comment) => ({
      id: comment.id,
      content: comment.content,
      date: comment.createdAt.toISOString(),
      author: comment.user.name,
      avatar: comment.user.avatarUrl,
      status: comment.status,
      isOwn: viewerUserId ? comment.userId === viewerUserId : false,
      likeCount: comment.likeCount,
      dislikeCount: comment.dislikeCount,
      replies: comment.replies.map((reply) => ({
        id: reply.id,
        content: reply.content,
        date: reply.createdAt.toISOString(),
        author: reply.isAuthorReply ? 'Thiên Canh' : reply.user.name,
        avatar: reply.isAuthorReply ? null : reply.user.avatarUrl,
        isAuthor: reply.isAuthorReply,
        replyToAuthor:
          reply.replyToCommentId && shopReplyIds.has(reply.replyToCommentId)
            ? 'Thiên Canh'
            : (reply.replyToUser?.name ?? null),
        status: reply.status,
        isOwn: viewerUserId ? reply.userId === viewerUserId : false,
        likeCount: reply.likeCount,
        dislikeCount: reply.dislikeCount,
      })),
    })),
  }
}

/** Đánh giá bài viết (Hữu ích / Chưa hữu ích và chấm sao 1–5) — tài khoản đã đăng nhập */
export async function upsertArticleFeedback(slug: string, userId: string, input: ArticleFeedbackBody) {
  const article = await findPublicArticleOrThrow(slug)

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Article" WHERE "id" = ${article.id} FOR NO KEY UPDATE`
    const existing = await tx.articleFeedback.findUnique({
      where: { articleId_userId: { articleId: article.id, userId } },
      select: { vote: true, rating: true },
    })

    const nextVote = input.vote !== undefined ? input.vote : (existing?.vote ?? null)
    const nextRating = input.rating !== undefined ? input.rating : (existing?.rating ?? null)

    if (nextVote === null && nextRating === null) {
      await tx.articleFeedback.deleteMany({ where: { articleId: article.id, userId } })
    } else {
      await tx.articleFeedback.upsert({
        where: { articleId_userId: { articleId: article.id, userId } },
        update: { vote: nextVote, rating: nextRating },
        create: { articleId: article.id, userId, vote: nextVote, rating: nextRating },
      })
    }

    const [likeCount, dislikeCount, ratingAgg, ratingBreakdown] = await Promise.all([
      tx.articleFeedback.count({ where: { articleId: article.id, vote: 'LIKE' } }),
      tx.articleFeedback.count({ where: { articleId: article.id, vote: 'DISLIKE' } }),
      tx.articleFeedback.aggregate({
        where: { articleId: article.id, rating: { not: null } },
        _sum: { rating: true },
        _count: { rating: true },
      }),
      readRatingBreakdown(tx, article.id),
    ])

    const ratingSum = ratingAgg._sum.rating ?? 0
    const ratingCount = ratingAgg._count.rating
    await tx.article.update({
      where: { id: article.id },
      data: { likeCount, dislikeCount, ratingSum, ratingCount },
    })

    return {
      stats: { likeCount, dislikeCount, ratingSum, ratingCount, ratingBreakdown },
      viewer: { vote: nextVote, rating: nextRating },
    }
  })
}

/** Gửi bình luận hoặc phản hồi 1 cấp cho bài viết (mặc định PENDING chờ quản trị viên duyệt) */
export async function createArticleComment(
  slug: string,
  userId: string,
  input: CreateArticleCommentBody,
  meta: { ipAddress?: string; userAgent?: string }
) {
  const article = await findPublicArticleOrThrow(slug)

  let parentId: string | null = null
  let replyToUserId: string | null = null
  let replyToCommentId: string | null = null
  let replyToIsShop = false

  if (input.parentId) {
    const parent = await prisma.articleComment.findFirst({
      where: { id: input.parentId, articleId: article.id, deletedAt: null },
      select: { id: true, parentId: true, userId: true, status: true },
    })
    if (!parent || parent.status !== 'APPROVED') throw new AppError(404, 'ARTICLE_COMMENT_NOT_FOUND')
    if (parent.parentId !== null) throw new AppError(400, 'ARTICLE_COMMENT_REPLY_NESTED')
    parentId = parent.id
    replyToUserId = parent.userId
    replyToCommentId = parent.id

    if (input.replyToCommentId && input.replyToCommentId !== parent.id) {
      const targetReply = await prisma.articleComment.findFirst({
        where: { id: input.replyToCommentId, parentId: parent.id, deletedAt: null, status: 'APPROVED' },
        select: { id: true, userId: true, isAuthorReply: true },
      })
      if (!targetReply) throw new AppError(404, 'ARTICLE_COMMENT_NOT_FOUND')
      replyToUserId = targetReply.userId
      replyToCommentId = targetReply.id
      replyToIsShop = targetReply.isAuthorReply
    }
  }

  const created = await prisma.articleComment.create({
    data: {
      articleId: article.id,
      parentId,
      replyToUserId,
      replyToCommentId,
      userId,
      isAuthorReply: false,
      content: input.content,
      status: 'PENDING',
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
    },
    include: {
      user: { select: { name: true, avatarUrl: true } },
      replyToUser: { select: { name: true } },
    },
  })

  return {
    id: created.id,
    parentId: created.parentId,
    content: created.content,
    date: created.createdAt.toISOString(),
    author: created.user.name,
    avatar: created.user.avatarUrl,
    isAuthor: false,
    replyToAuthor: replyToIsShop ? 'Thiên Canh' : (created.replyToUser?.name ?? null),
    status: created.status,
    isOwn: true,
    likeCount: 0,
    dislikeCount: 0,
  }
}

/** Bình chọn Hữu ích / Không hữu ích (hoặc gỡ) cho bình luận bài viết */
export async function voteArticleComment(slug: string, commentId: string, userId: string, input: ArticleCommentVoteBody) {
  const article = await findPublicArticleOrThrow(slug)

  return prisma.$transaction(async (tx) => {
    const comment = await tx.articleComment.findFirst({
      where: {
        id: commentId,
        articleId: article.id,
        deletedAt: null,
        status: 'APPROVED',
        OR: [{ parentId: null }, { parent: { status: 'APPROVED', deletedAt: null } }],
      },
      select: { id: true },
    })
    if (!comment) throw new AppError(404, 'ARTICLE_COMMENT_NOT_FOUND')

    if (input.vote === null) {
      await tx.articleCommentLike.deleteMany({ where: { commentId: comment.id, userId } })
    } else {
      await tx.articleCommentLike.upsert({
        where: { commentId_userId: { commentId: comment.id, userId } },
        update: { vote: input.vote },
        create: { commentId: comment.id, userId, vote: input.vote },
      })
    }

    const [likeCount, dislikeCount] = await Promise.all([
      tx.articleCommentLike.count({ where: { commentId: comment.id, vote: 'LIKE' } }),
      tx.articleCommentLike.count({ where: { commentId: comment.id, vote: 'DISLIKE' } }),
    ])

    await tx.articleComment.update({
      where: { id: comment.id },
      data: { likeCount, dislikeCount },
    })

    return { commentId: comment.id, vote: input.vote, likeCount, dislikeCount }
  })
}

/** Người dùng tự xóa mềm bình luận / phản hồi của chính mình */
export async function deleteOwnArticleComment(slug: string, commentId: string, userId: string) {
  const article = await findPublicArticleOrThrow(slug)

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Article" WHERE "id" = ${article.id} FOR NO KEY UPDATE`
    const existing = await tx.articleComment.findFirst({
      where: { id: commentId, articleId: article.id, userId, deletedAt: null },
      select: { id: true, parentId: true },
    })
    if (!existing) throw new AppError(404, 'ARTICLE_COMMENT_NOT_FOUND')

    const now = new Date()
    await tx.articleComment.update({
      where: { id: existing.id },
      data: { deletedAt: now, deletedById: userId },
    })
    if (existing.parentId === null) {
      await tx.articleComment.updateMany({
        where: { parentId: existing.id, deletedAt: null },
        data: { deletedAt: now, deletedById: userId },
      })
    }
    const commentCount = await syncArticleCommentCount(tx, article.id)
    return { id: existing.id, commentCount }
  })
}

/** Đánh giá đã duyệt và được ghim lên trang chủ. */
export async function listPublicStoreReviews(): Promise<PublicStoreReview[]> {
  const reviews = await prisma.storeReview.findMany({
    where: { status: 'APPROVED', deletedAt: null, isFeatured: true },
    orderBy: [{ featuredOrder: 'asc' }, { createdAt: 'desc' }],
    take: 6,
    select: {
      id: true,
      authorName: true,
      authorRole: true,
      authorRoleEn: true,
      content: true,
      contentEn: true,
      photoUrl: true,
      rating: true,
    },
  })
  return reviews.map((review) => ({
    id: review.id,
    author: review.authorName,
    image: review.photoUrl,
    rating: review.rating,
    role: { vi: review.authorRole || review.authorRoleEn || '', en: review.authorRoleEn || review.authorRole || '' },
    content: { vi: review.content, en: review.contentEn || review.content },
  }))
}

/** Cấu hình chung đã chuẩn hóa, dành cho giao diện cửa hàng. */
export async function getPublicStorefrontSettings() {
  const [row, shipping] = await Promise.all([
    prisma.storefrontSettings.findUnique({
      where: { id: 1 },
      select: { version: true, settings: true },
    }),
    loadShippingPolicy(),
  ])
  const settings = toPublicStorefrontSettings(row?.settings, row?.version ?? 0)
  return {
    ...settings,
    shippingPayment: publicShippingPayment(shipping.policy, settings.site.brand.locations),
    shippingPaymentVersion: shipping.version,
  }
}

/** Văn bản pháp lý công khai theo slug (`terms` | `privacy`) và ngôn ngữ hiển thị. */
export async function getPublicLegalDocument(
  slug: LegalDocumentSlug,
  locale: Locale
): Promise<PublicLegalDocument> {
  const doc = await prisma.legalDocument.findUnique({
    where: { slug },
    select: {
      slug: true,
      title: true,
      titleEn: true,
      subtitle: true,
      subtitleEn: true,
      content: true,
      contentEn: true,
      version: true,
      effectiveDate: true,
      updatedAt: true,
    },
  })
  if (!doc) throw new AppError(404, 'LEGAL_DOCUMENT_NOT_FOUND')

  return {
    slug,
    title: pickLocalized(doc, 'title', locale) ?? doc.title,
    subtitle: pickLocalized(doc, 'subtitle', locale) ?? doc.subtitle ?? '',
    content: pickLocalized(doc, 'content', locale) ?? doc.content,
    version: doc.version,
    effectiveDate: doc.effectiveDate?.toISOString() ?? null,
    updatedAt: doc.updatedAt.toISOString(),
  }
}

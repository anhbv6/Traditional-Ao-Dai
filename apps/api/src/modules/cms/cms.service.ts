import { prisma } from '@repo/db'
import { pickLocalized, type Locale } from '@repo/shared'
import { type PublicStoreReview } from '@repo/shared/catalog'
import { toPublicStorefrontSettings } from '@repo/shared/storefront-settings'
import { AppError } from '../../core/http/AppError'
import { loadShippingPolicy, publicShippingPayment } from '../../core/utils/shippingPolicy'

/** Ước lượng phút đọc từ số từ của thân bài (200 từ/phút, tối thiểu 1 phút) */
function estimateReadMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/** Danh sách FAQ đang hiển thị cùng chủ đề (công khai cho storefront) */
export async function listPublicFaqs(locale: Locale) {
  const [topics, faqs] = await Promise.all([
    prisma.faqTopic.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      select: { code: true, name: true, nameEn: true },
    }),
    prisma.faq.findMany({
      where: { isActive: true },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        category: true,
        question: true,
        questionEn: true,
        answer: true,
        answerEn: true,
      },
    }),
  ])

  return {
    topics: topics.map((topic) => ({
      code: topic.code,
      label: pickLocalized(topic, 'name', locale) ?? topic.name,
    })),
    items: faqs.map((faq) => ({
      id: faq.id,
      category: faq.category,
      question: pickLocalized(faq, 'question', locale) ?? faq.question,
      answer: pickLocalized(faq, 'answer', locale) ?? faq.answer,
    })),
  }
}

/** Danh sách bài viết đã đăng cho trang Tin tức */
export async function listPublicArticles(locale: Locale) {
  const [articles, categories] = await Promise.all([
    prisma.article.findMany({
      where: { isPublished: true },
      orderBy: [{ publishedAt: 'desc' }, { updatedAt: 'desc' }],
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

  return articles.filter((article) => !article.category || catMap.get(article.category)?.isActive !== false).map((article) => {
    const cat = article.category ? catMap.get(article.category) : null
    const body = pickLocalized(article, 'content', locale) ?? article.content
    return {
      id: article.id,
      slug: article.slug,
      title: {
        vi: article.title,
        en: article.titleEn || article.title,
      },
      description: {
        vi: article.excerpt || '',
        en: article.excerptEn || article.excerpt || '',
      },
      categoryCode: article.category || 'guide',
      category: {
        vi: cat?.name || article.category || 'Cẩm nang',
        en: cat?.nameEn || cat?.name || article.category || 'Guide',
      },
      imageSrc: article.thumbnail || '/images/placeholder.jpg',
      date: (article.publishedAt ?? article.updatedAt).toISOString(),
      readMinutes: estimateReadMinutes(body),
      authorName: article.author?.name || 'Thiên Canh',
    }
  })
}

/** Chi tiết một bài viết đã đăng theo slug */
export async function getPublicArticleBySlug(slug: string, locale: Locale) {
  const article = await prisma.article.findFirst({
    where: { slug, isPublished: true },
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
      publishedAt: true,
      updatedAt: true,
      author: { select: { name: true } },
      comments: {
        where: { parentId: null, status: 'APPROVED', deletedAt: null },
        orderBy: { createdAt: 'desc' }, take: 30,
        select: { id: true, content: true, createdAt: true, user: { select: { name: true } },
          replies: { where: { status: 'APPROVED', deletedAt: null }, orderBy: { createdAt: 'asc' }, take: 10,
            select: { id: true, content: true, createdAt: true, isAuthorReply: true, user: { select: { name: true } } },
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

  const body = pickLocalized(article, 'content', locale) ?? article.content
  return {
    id: article.id,
    slug: article.slug,
    title: {
      vi: article.title,
      en: article.titleEn || article.title,
    },
    description: {
      vi: article.excerpt || '',
      en: article.excerptEn || article.excerpt || '',
    },
    content: body,
    categoryCode: article.category || 'guide',
    category: {
      vi: cat?.name || article.category || 'Cẩm nang',
      en: cat?.nameEn || cat?.name || article.category || 'Guide',
    },
    imageSrc: article.thumbnail || '/images/placeholder.jpg',
    date: (article.publishedAt ?? article.updatedAt).toISOString(),
    readMinutes: estimateReadMinutes(body),
    authorName: article.author?.name || 'Thiên Canh',
    comments: article.comments.map((comment) => ({ id: comment.id, content: comment.content,
      date: comment.createdAt.toISOString(), author: comment.user.name,
      replies: comment.replies.map((reply) => ({ id: reply.id, content: reply.content,
        date: reply.createdAt.toISOString(), author: reply.isAuthorReply ? 'Thiên Canh' : reply.user.name,
      })),
    })),
  }
}

/** Đánh giá đã duyệt và được ghim lên trang chủ. */
export async function listPublicStoreReviews(): Promise<PublicStoreReview[]> {
  const reviews = await prisma.storeReview.findMany({
    where: { status: 'APPROVED', deletedAt: null, isFeatured: true },
    orderBy: [{ featuredOrder: 'asc' }, { createdAt: 'desc' }], take: 6,
    select: { id: true, authorName: true, authorRole: true, authorRoleEn: true, content: true, contentEn: true, photoUrl: true, rating: true },
  })
  return reviews.map((review) => ({ id: review.id, author: review.authorName, image: review.photoUrl, rating: review.rating,
    role: { vi: review.authorRole || review.authorRoleEn || '', en: review.authorRoleEn || review.authorRole || '' },
    content: { vi: review.content, en: review.contentEn || review.content },
  }))
}

/** Cấu hình chung đã chuẩn hóa, dành cho giao diện cửa hàng. */
export async function getPublicStorefrontSettings() {
  const [row, shipping] = await Promise.all([prisma.storefrontSettings.findUnique({
    where: { id: 1 },
    select: { version: true, settings: true },
  }), loadShippingPolicy()])
  const settings = toPublicStorefrontSettings(row?.settings, row?.version ?? 0)
  return {
    ...settings,
    shippingPayment: publicShippingPayment(shipping.policy, settings.site.brand.locations),
    shippingPaymentVersion: shipping.version,
  }
}

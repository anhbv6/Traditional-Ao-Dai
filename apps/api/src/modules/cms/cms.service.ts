import { prisma } from '@repo/db'
import { pickLocalized, type Locale } from '@repo/shared'
import { AppError } from '../../core/http/AppError'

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
      where: { isActive: true },
      select: { code: true, name: true, nameEn: true },
    }),
  ])

  const catMap = new Map(categories.map((c) => [c.code, c]))

  return articles.map((article) => {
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
    },
  })
  if (!article) throw new AppError(404, 'ARTICLE_NOT_FOUND')

  const cat = article.category
    ? await prisma.articleCategory.findUnique({
        where: { code: article.category },
        select: { name: true, nameEn: true },
      })
    : null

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
  }
}

/** Cấu hình storefront công khai (StorefrontSettings + tóm tắt giao hàng / thanh toán không gồm bí mật đối tác) */
export async function getPublicStorefrontSettings() {
  const [siteRow, policyRow] = await Promise.all([
    prisma.storefrontSettings.findUnique({ where: { id: 1 }, select: { version: true, settings: true, updatedAt: true } }),
    prisma.shippingPaymentPolicy.findUnique({ where: { id: 1 }, select: { version: true, settings: true, updatedAt: true } }),
  ])

  let shippingPayment: Record<string, unknown> | null = null
  if (policyRow?.settings && typeof policyRow.settings === 'object' && !Array.isArray(policyRow.settings)) {
    const { _partnerSecrets: _ignored, ...safePolicy } = policyRow.settings as Record<string, unknown>
    shippingPayment = safePolicy
  }

  return {
    site: siteRow?.settings ?? null,
    siteVersion: siteRow?.version ?? 0,
    shippingPayment,
    shippingPaymentVersion: policyRow?.version ?? 0,
  }
}

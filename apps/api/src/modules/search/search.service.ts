import { prisma, type Prisma } from '@repo/db'
import { pickLocalized, toVnd, type Locale } from '@repo/shared'
import { BESPOKE_PRODUCT_SLUG } from '@repo/shared/bespoke'
import { isFiber, resolveMaterialAvailability, topsFromRolls, type Fiber } from '@repo/shared/materials'
import { normalizeOrderCode, ORDER_CODE_REGEX } from '@repo/shared/orders'
import {
  SEARCH_MIN_LENGTH,
  type HeaderSearchResponse,
  type SearchArticleItem,
  type SearchCategoryItem,
  type SearchCollectionItem,
  type SearchIntent,
  type SearchMaterialItem,
  type SearchProductItem,
} from '@repo/shared/search'
import { redis } from '../../infra/redis'
import {
  PUBLIC_PRODUCT_WHERE,
  readActiveSales,
  resolveCatalogPrice,
  type ActiveSale,
} from '../../core/utils/catalogPricing'
import { productMaterialsUsable, readUsableProductMaterials } from '../../core/utils/materialAvailability'
import { type HeaderSearchQuery } from './search.schema'

const PUBLIC_WHERE = {
  ...PUBLIC_PRODUCT_WHERE,
  slug: { not: BESPOKE_PRODUCT_SLUG },
} satisfies Prisma.ProductWhereInput

const PUBLIC_COLLECTION_WHERE = {
  deletedAt: null,
  status: { in: ['ACTIVE', 'COMING_SOON'] },
} satisfies Prisma.CollectionWhereInput

const FEATURED_LIMIT = 4
const MAX_CATEGORIES = 4
const MAX_COLLECTIONS = 3
const MAX_MATERIALS = 3
const MAX_ARTICLES = 3
const MAX_POPULAR_KEYWORDS = 6

/** Cửa sổ trượt 7 ngày cho từ khóa tìm kiếm xu hướng trong Redis */
const TRENDING_WINDOW_DAYS = 7
const TRENDING_DAY_DECAY = 0.78
const TRENDING_KEY_TTL_SECONDS = 10 * 24 * 60 * 60
const TRENDING_DISPLAY_TTL_SECONDS = 14 * 24 * 60 * 60
const TRENDING_DEDUPE_TTL_SECONDS = 5 * 60

/** Trọng số đánh giá Bayesian (tránh SP 1 đánh giá 5★ ảo vượt SP nhiều đánh giá tốt) */
const BAYESIAN_PRIOR_RATING = 4.2
const BAYESIAN_PRIOR_WEIGHT = 3

const FIBER_KEYWORDS: Record<Fiber, string> = {
  SILK: 'to tam lua silk mulberry',
  COTTON: 'cotton bong',
  LINEN: 'lanh linen dui',
  HEMP: 'gai dau hemp',
  BAMBOO: 'soi tre bamboo',
  VISCOSE: 'viscose',
  POLYESTER: 'polyester',
  SPANDEX: 'spandex co gian',
  NYLON: 'nylon voan',
  WOOL: 'len wool',
  OTHER: 'soi khac',
}

const BESPOKE_INTENT_KEYWORDS = [
  'may do',
  'thiet ke rieng',
  'dat may',
  'custom',
  'bespoke',
  'tailor',
  'so do',
]

const searchProductSelect = {
  id: true,
  slug: true,
  code: true,
  name: true,
  nameEn: true,
  description: true,
  descriptionEn: true,
  images: true,
  basePrice: true,
  saleMode: true,
  isCustomFit: true,
  isFeatured: true,
  soldCount: true,
  ratingCount: true,
  ratingSum: true,
  createdAt: true,
  materialId: true,
  setItems: true,
  category: {
    select: {
      id: true,
      parentId: true,
      slug: true,
      name: true,
      nameEn: true,
      parent: { select: { name: true, nameEn: true } },
    },
  },
  material: {
    select: { id: true, code: true, name: true, nameEn: true },
  },
  variants: {
    select: {
      size: true,
      price: true,
      stock: true,
      color: true,
      colorId: true,
      colorValue: { select: { id: true, name: true, nameEn: true } },
    },
  },
  collections: {
    select: {
      collectionId: true,
      collection: { select: { slug: true, name: true, nameEn: true, status: true, deletedAt: true } },
    },
  },
  attributes: {
    where: { attributeValue: { isActive: true, group: { isActive: true } } },
    select: {
      attributeValue: { select: { id: true, name: true, nameEn: true } },
    },
  },
} satisfies Prisma.ProductSelect

type SearchProductRow = Prisma.ProductGetPayload<{ select: typeof searchProductSelect }>

/** Chuẩn hóa tiếng Việt không dấu + chữ thường để so khớp linh hoạt có dấu / không dấu */
function normalizeText(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenize(value: string): string[] {
  return normalizeText(value).split(' ').filter(Boolean)
}

function formatUtcDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Nhận diện ý định đặc biệt (tra cứu mã đơn TC-YYMM-XXXX hoặc nhu cầu may đo riêng) */
function detectIntent(rawQuery: string): SearchIntent | null {
  const normalizedCode = normalizeOrderCode(rawQuery)
  if (ORDER_CODE_REGEX.test(normalizedCode)) {
    return { kind: 'ORDER_TRACKING', code: normalizedCode }
  }
  const normalized = normalizeText(rawQuery)
  if (normalized.length >= SEARCH_MIN_LENGTH && BESPOKE_INTENT_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return { kind: 'BESPOKE_CUSTOM' }
  }
  return null
}

/**
 * Ghi nhận từ khóa tìm kiếm thật vào Redis Sorted Set theo ngày (chống spam theo IP 5 phút).
 * Không bao giờ làm hỏng luồng tìm kiếm nếu Redis tạm lỗi.
 */
export async function recordSearchTrend(rawQuery: string, locale: Locale, clientIp: string): Promise<void> {
  const cleaned = rawQuery.replace(/\s+/g, ' ').trim()
  if (cleaned.length < SEARCH_MIN_LENGTH || cleaned.length > 60) return
  if (ORDER_CODE_REGEX.test(normalizeOrderCode(cleaned))) return

  const normalized = normalizeText(cleaned)
  if (normalized.length < SEARCH_MIN_LENGTH) return

  try {
    const dedupeKey = `search:dedupe:${clientIp}:${locale}:${normalized}`
    const acquired = await redis.set(dedupeKey, '1', 'EX', TRENDING_DEDUPE_TTL_SECONDS, 'NX')
    if (!acquired) return

    const dayKey = `search:trending:${locale}:${formatUtcDay(new Date())}`
    const displayKey = `search:display:${locale}`
    const pipeline = redis.pipeline()
    pipeline.zincrby(dayKey, 1, normalized)
    pipeline.expire(dayKey, TRENDING_KEY_TTL_SECONDS)
    pipeline.hset(displayKey, normalized, cleaned)
    pipeline.expire(displayKey, TRENDING_DISPLAY_TTL_SECONDS)
    await pipeline.exec()
  } catch (error) {
    console.error('Lỗi ghi nhận xu hướng tìm kiếm:', error instanceof Error ? error.message : error)
  }
}

/** Đọc top từ khóa xu hướng trong 7 ngày gần nhất từ Redis với suy giảm theo thời gian (0.78^d) */
async function readTrendingKeywords(locale: Locale): Promise<Array<{ keyword: string; score: number }>> {
  try {
    const now = new Date()
    const dayKeys = Array.from({ length: TRENDING_WINDOW_DAYS }, (_, dayOffset) => {
      const date = new Date(now.getTime() - dayOffset * 24 * 60 * 60 * 1000)
      return `search:trending:${locale}:${formatUtcDay(date)}`
    })

    const pipeline = redis.pipeline()
    for (const key of dayKeys) {
      pipeline.zrevrange(key, 0, 19, 'WITHSCORES')
    }
    const responses = await pipeline.exec()
    if (!responses) return []

    const scoreMap = new Map<string, number>()
    responses.forEach((result, dayOffset) => {
      const [err, raw] = result
      if (err || !Array.isArray(raw)) return
      const decay = Math.pow(TRENDING_DAY_DECAY, dayOffset)
      for (let i = 0; i < raw.length - 1; i += 2) {
        const term = String(raw[i])
        const count = Number(raw[i + 1])
        if (!term || !Number.isFinite(count) || count <= 0) continue
        scoreMap.set(term, (scoreMap.get(term) ?? 0) + count * decay)
      }
    })

    if (scoreMap.size === 0) return []
    const terms = [...scoreMap.keys()]
    const displays = await redis.hmget(`search:display:${locale}`, ...terms)

    return terms
      .map((term, index) => ({
        keyword: (displays[index] || term).trim(),
        score: scoreMap.get(term) ?? 0,
      }))
      .sort((a, b) => b.score - a.score)
  } catch {
    return []
  }
}

/** Tính giá thực tế thấp nhất sau SaleEvent và trạng thái khả dụng của sản phẩm */
function toSearchProductItem(
  row: SearchProductRow,
  locale: Locale,
  sales: ActiveSale[],
  usableIds: ReadonlySet<string>
): SearchProductItem {
  const canTailor = productMaterialsUsable(row, usableIds)
  const baseVnd = toVnd(row.basePrice)

  const candidates = row.variants
    .filter(({ size }) => row.saleMode !== 'CUSTOM' || size === 'CUSTOM')
    .map((variant) => {
      const base = toVnd(variant.price ?? row.basePrice)
      const tailored = variant.size === 'CUSTOM'
      const { price } = resolveCatalogPrice(row, sales, base, 1, tailored)
      return {
        price,
        originalPrice: price < base ? base : undefined,
        available: tailored ? canTailor : variant.stock > 0,
      }
    })

  if (candidates.length === 0) {
    const tailored = row.saleMode === 'CUSTOM'
    const { price } = resolveCatalogPrice(row, sales, baseVnd, 1, tailored)
    candidates.push({
      price,
      originalPrice: price < baseVnd ? baseVnd : undefined,
      available: tailored ? canTailor : true,
    })
  } else if ((row.saleMode === 'CUSTOM' || row.isCustomFit) && !row.variants.some((v) => v.size === 'CUSTOM')) {
    const { price } = resolveCatalogPrice(row, sales, baseVnd, 1, true)
    candidates.push({
      price,
      originalPrice: price < baseVnd ? baseVnd : undefined,
      available: canTailor,
    })
  }

  const availableCandidates = candidates.filter((c) => c.available)
  const pool = availableCandidates.length > 0 ? availableCandidates : candidates
  const cheapest = pool.reduce((best, cur) => (cur.price < best.price ? cur : best), pool[0])

  return {
    slug: row.slug,
    code: row.code,
    name: pickLocalized(row, 'name', locale),
    categoryName: pickLocalized(row.category, 'name', locale),
    materialName: row.material ? pickLocalized(row.material, 'name', locale) : null,
    image: row.images[0] ?? null,
    price: cheapest.price,
    originalPrice: cheapest.originalPrice,
    saleMode: row.saleMode,
    isCustomFit: row.isCustomFit,
    available: availableCandidates.length > 0,
  }
}

/** Chấm điểm liên quan cho sản phẩm khi khách nhập từ khóa (0 = không khớp) */
function scoreProductRow(row: SearchProductRow, phrase: string, tokens: string[], locale: Locale): number {
  const codeNorm = normalizeText(row.code)
  if (codeNorm === phrase) return 200
  if (codeNorm.startsWith(phrase)) return 160

  const primaryName = normalizeText(pickLocalized(row, 'name', locale))
  const otherName = normalizeText(locale === 'vi' ? row.nameEn : row.name)

  const saleKeywords =
    row.saleMode === 'CUSTOM' || row.isCustomFit
      ? 'may do theo so do custom tailor bespoke'
      : row.saleMode === 'SET'
        ? 'theo bo set nguyen bo co san'
        : 'co san hang san ready to wear'

  const haystack = normalizeText(
    [
      row.code,
      row.slug,
      row.name,
      row.nameEn,
      row.description,
      row.descriptionEn,
      row.category.name,
      row.category.nameEn,
      row.category.parent?.name,
      row.category.parent?.nameEn,
      row.material?.code,
      row.material?.name,
      row.material?.nameEn,
      ...row.variants.flatMap((v) => [v.color, v.colorValue?.name, v.colorValue?.nameEn]),
      ...row.attributes.flatMap((a) => [a.attributeValue.name, a.attributeValue.nameEn]),
      ...row.collections
        .filter((c) => c.collection.deletedAt === null && (c.collection.status === 'ACTIVE' || c.collection.status === 'COMING_SOON'))
        .flatMap((c) => [c.collection.slug, c.collection.name, c.collection.nameEn]),
      saleKeywords,
    ].join(' ')
  )

  if (!tokens.every((token) => haystack.includes(token))) return 0

  if (primaryName.startsWith(phrase)) return 120
  if (primaryName.includes(phrase)) return 95
  if (otherName && otherName.includes(phrase)) return 85
  if (tokens.every((token) => primaryName.includes(token))) return 70
  if (codeNorm.includes(phrase)) return 65

  const metaHaystack = normalizeText(
    [row.category.name, row.category.nameEn, row.material?.name, row.material?.nameEn].join(' ')
  )
  if (tokens.every((token) => metaHaystack.includes(token))) return 50
  return 25
}

/**
 * Thuật toán gợi ý sản phẩm lai (Hybrid Recommendation):
 * 1. Điểm nền khách quan: doanh số logarit + đánh giá Bayesian + độ mới 30 ngày + SaleEvent + nổi bật.
 * 2. Điểm cá nhân hóa (Content-Based Filtering): tương đồng danh mục, chất liệu, màu, đặc tính, phân khúc giá
 *    từ Wishlist / Giỏ hàng (`contextSlugs`) và từ khóa tìm kiếm gần đây (`recentQueries`).
 * 3. Loại trừ sản phẩm đã có trong giỏ (`excludeSlugs`) & đa dạng hóa danh mục (MMR-style).
 */
function recommendProducts(params: {
  rows: SearchProductRow[]
  locale: Locale
  sales: ActiveSale[]
  usableIds: ReadonlySet<string>
  recentQueries: string[]
  contextSlugs: string[]
  excludeSlugs: string[]
  now: Date
  limit?: number
}): { items: SearchProductItem[]; personalized: boolean } {
  const { rows, locale, sales, usableIds, recentQueries, contextSlugs, excludeSlugs, now, limit = FEATURED_LIMIT } = params
  if (rows.length === 0) return { items: [], personalized: false }

  const mapped = rows.map((row) => ({
    row,
    item: toSearchProductItem(row, locale, sales, usableIds),
  }))

  const contextSlugSet = new Set(contextSlugs.map((s) => s.toLowerCase()))
  const excludeSlugSet = new Set(excludeSlugs.map((s) => s.toLowerCase()))

  // Xây dựng hồ sơ sở thích từ các sản phẩm khách đã thích / cho vào giỏ
  const profileCategoryIds = new Set<string>()
  const profileParentIds = new Set<string>()
  const profileMaterialIds = new Set<string>()
  const profileColorIds = new Set<string>()
  const profileAttributeIds = new Set<string>()
  const profilePrices: number[] = []

  for (const { row, item } of mapped) {
    if (!contextSlugSet.has(row.slug.toLowerCase())) continue
    profileCategoryIds.add(row.category.id)
    if (row.category.parentId) profileParentIds.add(row.category.parentId)
    if (row.materialId) profileMaterialIds.add(row.materialId)
    for (const v of row.variants) {
      if (v.colorId) profileColorIds.add(v.colorId)
    }
    for (const a of row.attributes) {
      profileAttributeIds.add(a.attributeValue.id)
    }
    profilePrices.push(item.price)
  }

  const hasProfile = profileCategoryIds.size > 0
  const avgProfilePrice =
    profilePrices.length > 0 ? profilePrices.reduce((sum, p) => sum + p, 0) / profilePrices.length : 0

  const parsedRecent = recentQueries
    .map((q) => {
      const tokens = tokenize(q)
      return { phrase: tokens.join(' '), tokens }
    })
    .filter((entry) => entry.tokens.length > 0)
    .slice(0, 4)

  const recentWeights = [20, 14, 9, 5]
  let anyAffinityHit = false

  // Loại bỏ sản phẩm đang có trong giỏ hàng nếu vẫn đủ ứng viên khác
  const nonExcluded = mapped.filter(({ row }) => !excludeSlugSet.has(row.slug.toLowerCase()))
  const candidates = nonExcluded.length >= limit ? nonExcluded : mapped

  const scored = candidates.map(({ row, item }) => {
    // 1. Điểm nền chất lượng & sức hút
    const salesScore = Math.log1p(Math.max(0, row.soldCount)) * 18
    const bayesianRating =
      (row.ratingSum + BAYESIAN_PRIOR_RATING * BAYESIAN_PRIOR_WEIGHT) / (row.ratingCount + BAYESIAN_PRIOR_WEIGHT)
    const ratingScore = bayesianRating * 8
    const ageDays = Math.max(0, (now.getTime() - row.createdAt.getTime()) / (24 * 60 * 60 * 1000))
    const recencyScore = Math.max(0, 1 - ageDays / 30) * 14
    const saleBoost = item.originalPrice && item.originalPrice > item.price ? 10 : 0
    const featuredBoost = row.isFeatured ? 8 : 0
    const stockPenalty = item.available ? 0 : -100

    let score = salesScore + ratingScore + recencyScore + saleBoost + featuredBoost + stockPenalty

    // 2. Điểm tương đồng nội dung từ Wishlist / Giỏ hàng
    if (hasProfile && !contextSlugSet.has(row.slug.toLowerCase())) {
      let affinity = 0
      if (profileCategoryIds.has(row.category.id)) affinity += 22
      else if (row.category.parentId && profileParentIds.has(row.category.parentId)) affinity += 10

      if (row.materialId && profileMaterialIds.has(row.materialId)) affinity += 18

      let traitOverlap = 0
      for (const v of row.variants) {
        if (v.colorId && profileColorIds.has(v.colorId)) traitOverlap += 1
      }
      for (const a of row.attributes) {
        if (profileAttributeIds.has(a.attributeValue.id)) traitOverlap += 1
      }
      affinity += Math.min(24, traitOverlap * 6)

      if (avgProfilePrice > 0 && Math.abs(item.price - avgProfilePrice) / avgProfilePrice <= 0.35) {
        affinity += 10
      }

      if (affinity > 0) {
        anyAffinityHit = true
        score += affinity
      }
    }

    // 3. Điểm tương đồng từ lịch sử tìm kiếm gần đây
    if (parsedRecent.length > 0) {
      let bestRecentBoost = 0
      parsedRecent.forEach((recent, idx) => {
        if (scoreProductRow(row, recent.phrase, recent.tokens, locale) > 0) {
          bestRecentBoost = Math.max(bestRecentBoost, recentWeights[idx] ?? 5)
        }
      })
      if (bestRecentBoost > 0) {
        anyAffinityHit = true
        score += bestRecentBoost
      }
    }

    return { row, item, score }
  })

  // 4. Chọn top K có đa dạng hóa danh mục (tránh lặp quá 2 SP cùng danh mục khi có ứng viên khác)
  const remaining = [...scored]
  const picked: SearchProductItem[] = []
  const pickedByCategory = new Map<string, number>()

  while (picked.length < limit && remaining.length > 0) {
    let bestIndex = 0
    let bestAdjusted = -Infinity
    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = remaining[i]
      const catCount = pickedByCategory.get(candidate.row.category.id) ?? 0
      const diversityPenalty = catCount >= 2 ? 12 : catCount === 1 ? 3 : 0
      const adjusted = candidate.score - diversityPenalty
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted
        bestIndex = i
      }
    }
    const [chosen] = remaining.splice(bestIndex, 1)
    picked.push(chosen.item)
    pickedByCategory.set(chosen.row.category.id, (pickedByCategory.get(chosen.row.category.id) ?? 0) + 1)
  }

  return {
    items: picked,
    personalized: anyAffinityHit,
  }
}

/** Chấm điểm chung cho danh mục / bộ sưu tập / chất liệu / bài viết */
function scoreSimpleText(primary: string, secondary: string, phrase: string, tokens: string[]): number {
  const full = `${primary} ${secondary}`.trim()
  if (!tokens.every((token) => full.includes(token))) return 0
  if (primary === phrase) return 150
  if (primary.startsWith(phrase)) return 120
  if (primary.includes(phrase)) return 90
  if (tokens.every((token) => primary.includes(token))) return 65
  return 30
}

/** Đọc ảnh mẫu đầu tiên từ `colorImages` nếu chất liệu chưa có `closeupImages` */
function firstMaterialColorImage(raw: Prisma.JsonValue): string | null {
  if (!Array.isArray(raw)) return null
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    if (typeof rec.image === 'string' && rec.image.trim()) return rec.image.trim()
    if (Array.isArray(rec.images)) {
      const found = rec.images.find((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim()))
      if (found) return found.trim()
    }
  }
  return null
}

/**
 * Thuật toán gợi ý từ khóa phổ biến (100% dữ liệu thật, không mock):
 * Ưu tiên từ khóa xu hướng Redis 7 ngày (time-decay) → bổ sung bằng ứng viên thực từ Catalog
 * chấm điểm theo doanh số + số sản phẩm + độ nổi bật (bộ sưu tập, danh mục, chất liệu, thuộc tính).
 */
function buildPopularKeywords(params: {
  trending: Array<{ keyword: string; score: number }>
  productRows: SearchProductRow[]
  collections: Array<{ name: string; showOnHomepage: boolean }>
  materials: Array<{ code: string; name: string }>
  locale: Locale
}): string[] {
  const { trending, productRows, collections, materials, locale } = params
  const seen = new Set<string>()
  const result: string[] = []

  const tryPush = (label: string) => {
    const clean = label.trim()
    if (clean.length < SEARCH_MIN_LENGTH) return
    const key = normalizeText(clean)
    if (seen.has(key)) return
    seen.add(key)
    result.push(clean)
  }

  // Tầng 1: từ khóa tìm kiếm thực tế đang thịnh hành trong Redis (7 ngày)
  for (const entry of trending) {
    if (result.length >= MAX_POPULAR_KEYWORDS) return result
    tryPush(entry.keyword)
  }

  // Tầng 2: chấm điểm ứng viên thực từ dữ liệu cửa hàng (cold-start / bổ sung cho đủ 6)
  const candidateScores = new Map<string, { label: string; score: number }>()
  const addCandidate = (label: string, points: number) => {
    const clean = label.trim()
    if (clean.length < SEARCH_MIN_LENGTH) return
    const key = normalizeText(clean)
    const existing = candidateScores.get(key)
    if (existing) existing.score += points
    else candidateScores.set(key, { label: clean, score: points })
  }

  // Danh mục & chất liệu & thuộc tính nổi bật theo mật độ sản phẩm + doanh số thực
  for (const row of productRows) {
    const weight = 4 + Math.log1p(Math.max(0, row.soldCount)) * 3 + (row.isFeatured ? 2 : 0)
    addCandidate(pickLocalized(row.category, 'name', locale), weight * 1.4)
    if (row.material) {
      addCandidate(pickLocalized(row.material, 'name', locale), weight * 1.1)
    }
    for (const attr of row.attributes.slice(0, 3)) {
      addCandidate(pickLocalized(attr.attributeValue, 'name', locale), weight * 0.45)
    }
  }

  for (const col of collections) {
    addCandidate(col.name, col.showOnHomepage ? 26 : 16)
  }

  for (const mat of materials) {
    addCandidate(mat.name, 10)
  }

  const ranked = [...candidateScores.values()].sort((a, b) => b.score - a.score)
  for (const candidate of ranked) {
    if (result.length >= MAX_POPULAR_KEYWORDS) break
    tryPush(candidate.label)
  }

  return result.slice(0, MAX_POPULAR_KEYWORDS)
}

/**
 * Tìm kiếm toàn cục + hệ gợi ý cho Header Storefront:
 * - `q.length < 2` → chế độ `discovery` (từ khóa xu hướng thật + 4 sản phẩm gợi ý cá nhân hóa/nổi bật).
 * - `q.length >= 2` → tìm đa thực thể song song + ghi nhận xu hướng thật khi có kết quả khớp.
 */
export async function executeHeaderSearch(
  query: HeaderSearchQuery,
  clientIp: string
): Promise<HeaderSearchResponse> {
  const { q, locale, limit, recent, context, exclude } = query
  const trimmed = q.trim()
  const intent = detectIntent(trimmed)
  const isSearchMode = trimmed.length >= SEARCH_MIN_LENGTH
  const now = new Date()

  // Lối tắt nhanh khi khách gõ đúng mã đơn hàng TC-YYMM-XXXX: không cần quét 5 bảng catalog
  if (intent?.kind === 'ORDER_TRACKING') {
    return {
      mode: 'search',
      query: trimmed,
      intent,
      totalProducts: 0,
      totalMatches: 0,
      products: [],
      categories: [],
      collections: [],
      materials: [],
      articles: [],
      popularKeywords: [],
      featuredProducts: [],
      personalized: false,
    }
  }

  // Chế độ khám phá: trả từ khóa phổ biến thật + 4 sản phẩm gợi ý theo thuật toán lai
  if (!isSearchMode) {
    const [productRows, collections, materials, sales, trending] = await Promise.all([
      prisma.product.findMany({
        where: PUBLIC_WHERE,
        orderBy: [{ isFeatured: 'desc' }, { soldCount: 'desc' }, { createdAt: 'desc' }],
        select: searchProductSelect,
      }),
      prisma.collection.findMany({
        where: PUBLIC_COLLECTION_WHERE,
        orderBy: [{ showOnHomepage: 'desc' }, { homepageOrder: 'asc' }, { createdAt: 'desc' }],
        take: 6,
        select: { name: true, nameEn: true, showOnHomepage: true },
      }),
      prisma.material.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: [{ position: 'asc' }, { name: 'asc' }],
        take: 6,
        select: { code: true, name: true, nameEn: true },
      }),
      readActiveSales(now),
      readTrendingKeywords(locale),
    ])

    const usableIds = await readUsableProductMaterials(productRows)
    const { items: featuredProducts, personalized } = recommendProducts({
      rows: productRows,
      locale,
      sales,
      usableIds,
      recentQueries: recent,
      contextSlugs: context,
      excludeSlugs: exclude,
      now,
      limit: FEATURED_LIMIT,
    })

    const popularKeywords = buildPopularKeywords({
      trending,
      productRows,
      collections: collections.map((c) => ({
        name: pickLocalized(c, 'name', locale),
        showOnHomepage: c.showOnHomepage,
      })),
      materials: materials.map((m) => ({ code: m.code, name: pickLocalized(m, 'name', locale) })),
      locale,
    })

    return {
      mode: 'discovery',
      query: trimmed,
      intent,
      totalProducts: 0,
      totalMatches: 0,
      products: [],
      categories: [],
      collections: [],
      materials: [],
      articles: [],
      popularKeywords,
      featuredProducts,
      personalized,
    }
  }

  // Chế độ tìm kiếm đa thực thể song song
  const tokens = tokenize(trimmed)
  const phrase = tokens.join(' ')

  const [productRows, categoryRows, collectionRows, materialRows, articleRows, sales, trending] = await Promise.all([
    prisma.product.findMany({
      where: PUBLIC_WHERE,
      orderBy: [{ isFeatured: 'desc' }, { soldCount: 'desc' }, { createdAt: 'desc' }],
      select: searchProductSelect,
    }),
    prisma.category.findMany({
      where: { isActive: true, OR: [{ parentId: null }, { parent: { isActive: true } }] },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        parentId: true,
        slug: true,
        name: true,
        nameEn: true,
        parent: { select: { name: true, nameEn: true } },
        _count: { select: { products: { where: PUBLIC_WHERE } } },
      },
    }),
    prisma.collection.findMany({
      where: PUBLIC_COLLECTION_WHERE,
      orderBy: [{ showOnHomepage: 'desc' }, { homepageOrder: 'asc' }, { createdAt: 'desc' }],
      select: {
        slug: true,
        name: true,
        nameEn: true,
        tagline: true,
        taglineEn: true,
        season: true,
        seasonEn: true,
        coverImage: true,
        status: true,
        showOnHomepage: true,
      },
    }),
    prisma.material.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: {
        code: true,
        name: true,
        nameEn: true,
        origin: true,
        originEn: true,
        composition: true,
        closeupImages: true,
        colorImages: true,
        metersPerTop: true,
        fabrics: {
          where: { isActive: true, remainingMeters: { gt: 0 } },
          select: { remainingMeters: true },
        },
      },
    }),
    prisma.article.findMany({
      where: { isPublished: true },
      orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }],
      take: 40,
      select: {
        slug: true,
        title: true,
        titleEn: true,
        excerpt: true,
        excerptEn: true,
        thumbnail: true,
        articleCategory: { select: { name: true, nameEn: true } },
      },
    }),
    readActiveSales(now),
    readTrendingKeywords(locale),
  ])

  const usableIds = await readUsableProductMaterials(productRows)

  // 1. Chấm điểm & xếp hạng sản phẩm
  const scoredProducts: { row: SearchProductRow; item: SearchProductItem; score: number }[] = []
  for (const row of productRows) {
    const score = scoreProductRow(row, phrase, tokens, locale)
    if (score <= 0) continue
    scoredProducts.push({ row, item: toSearchProductItem(row, locale, sales, usableIds), score })
  }
  scoredProducts.sort(
    (a, b) =>
      b.score - a.score ||
      Number(b.item.available) - Number(a.item.available) ||
      Number(b.row.isFeatured) - Number(a.row.isFeatured) ||
      b.row.soldCount - a.row.soldCount ||
      b.row.createdAt.getTime() - a.row.createdAt.getTime()
  )
  const products = scoredProducts.slice(0, limit).map((entry) => entry.item)

  // Tổng số sản phẩm gồm cả danh mục con cho từng danh mục cha
  const childCountByParent = new Map<string, number>()
  for (const cat of categoryRows) {
    if (cat.parentId) {
      childCountByParent.set(cat.parentId, (childCountByParent.get(cat.parentId) ?? 0) + cat._count.products)
    }
  }
  const categoryTotals = categoryRows.map((cat) => ({
    row: cat,
    name: pickLocalized(cat, 'name', locale),
    parentName: cat.parent ? pickLocalized(cat.parent, 'name', locale) : null,
    productCount: cat._count.products + (childCountByParent.get(cat.id) ?? 0),
  }))

  // 2. Danh mục khớp
  const categories: SearchCategoryItem[] = categoryTotals
    .filter((entry) => entry.productCount > 0)
    .map((entry) => ({
      entry,
      score: scoreSimpleText(
        normalizeText(entry.name),
        normalizeText([entry.row.name, entry.row.nameEn, entry.row.slug, entry.parentName].join(' ')),
        phrase,
        tokens
      ),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.entry.productCount - a.entry.productCount)
    .slice(0, MAX_CATEGORIES)
    .map(({ entry }) => ({
      slug: entry.row.slug,
      name: entry.name,
      parentName: entry.parentName,
      productCount: entry.productCount,
    }))

  // 3. Bộ sưu tập khớp
  const collections: SearchCollectionItem[] = collectionRows
    .map((row) => {
      const name = pickLocalized(row, 'name', locale)
      const tagline = pickLocalized(row, 'tagline', locale) || null
      const score = scoreSimpleText(
        normalizeText(name),
        normalizeText([row.name, row.nameEn, row.slug, row.tagline, row.taglineEn, row.season, row.seasonEn].join(' ')),
        phrase,
        tokens
      )
      return { row, name, tagline, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_COLLECTIONS)
    .map(({ row, name, tagline }) => ({
      slug: row.slug,
      name,
      tagline,
      coverImage: row.coverImage,
      status: row.status === 'COMING_SOON' ? 'COMING_SOON' : 'ACTIVE',
    }))

  // 4. Chất liệu vải (Thư mục vải) khớp
  const materials: SearchMaterialItem[] = materialRows
    .map((row) => {
      const name = pickLocalized(row, 'name', locale)
      const origin = pickLocalized(row, 'origin', locale) || null
      const fiberWords = Array.isArray(row.composition)
        ? row.composition
            .flatMap((entry) => {
              if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
              const fiber = (entry as Record<string, unknown>).fiber
              return isFiber(fiber) ? [FIBER_KEYWORDS[fiber]] : []
            })
            .join(' ')
        : ''
      const score = scoreSimpleText(
        normalizeText(name),
        normalizeText([row.code, row.name, row.nameEn, row.origin, row.originEn, fiberWords].join(' ')),
        phrase,
        tokens
      )
      const rolls = row.fabrics.map((f) => ({ remainingMeters: Number(f.remainingMeters), metersPerTop: null }))
      const tops = topsFromRolls(rolls, row.metersPerTop === null ? null : Number(row.metersPerTop))
      return {
        item: {
          code: row.code,
          name,
          origin,
          coverImage: row.closeupImages[0] ?? firstMaterialColorImage(row.colorImages),
          availability: resolveMaterialAvailability(rolls.length, tops),
        },
        score,
      }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MATERIALS)
    .map((x) => x.item)

  // 5. Bài viết (Chuyện của lụa & mây) khớp
  const articles: SearchArticleItem[] = articleRows
    .map((row) => {
      const title = pickLocalized(row, 'title', locale)
      const categoryName = row.articleCategory ? pickLocalized(row.articleCategory, 'name', locale) : null
      const score = scoreSimpleText(
        normalizeText(title),
        normalizeText([row.title, row.titleEn, row.excerpt, row.excerptEn, categoryName].join(' ')),
        phrase,
        tokens
      )
      return {
        item: {
          slug: row.slug,
          title,
          categoryName,
          thumbnail: row.thumbnail,
        },
        score,
      }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_ARTICLES)
    .map((x) => x.item)

  const totalMatches =
    scoredProducts.length + categories.length + collections.length + materials.length + articles.length

  // Chỉ ghi nhận xu hướng vào Redis khi từ khóa thực sự tìm ra kết quả hợp lệ (tránh rác / sai chính tả)
  if (totalMatches > 0) {
    void recordSearchTrend(trimmed, locale, clientIp)
  }

  const popularKeywords = buildPopularKeywords({
    trending,
    productRows,
    collections: collectionRows.map((c) => ({
      name: pickLocalized(c, 'name', locale),
      showOnHomepage: c.showOnHomepage,
    })),
    materials: materialRows.map((m) => ({ code: m.code, name: pickLocalized(m, 'name', locale) })),
    locale,
  })

  // Khi không tìm thấy kết quả nào: chạy thuật toán gợi ý lai làm phương án thay thế
  const fallbackRecommendation =
    totalMatches === 0
      ? recommendProducts({
          rows: productRows,
          locale,
          sales,
          usableIds,
          recentQueries: recent,
          contextSlugs: context,
          excludeSlugs: exclude,
          now,
          limit: FEATURED_LIMIT,
        })
      : { items: [], personalized: false }

  return {
    mode: 'search',
    query: trimmed,
    intent,
    totalProducts: scoredProducts.length,
    totalMatches,
    products,
    categories,
    collections,
    materials,
    articles,
    popularKeywords,
    featuredProducts: fallbackRecommendation.items,
    personalized: fallbackRecommendation.personalized,
  }
}

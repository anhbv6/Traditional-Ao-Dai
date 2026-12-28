export const CATALOG_SORT_OPTIONS = [
  'newest',
  'bestSeller',
  'priceAsc',
  'priceDesc',
  'rating',
  'featured',
  'relevance',
  'collection',
] as const
export type CatalogSortOption = (typeof CATALOG_SORT_OPTIONS)[number]

export const CATALOG_PURCHASE_TYPES = ['ready', 'custom'] as const
export type CatalogPurchaseType = (typeof CATALOG_PURCHASE_TYPES)[number]

export const CATALOG_SALE_MODES = ['SINGLE', 'SET', 'CUSTOM'] as const
export type CatalogSaleMode = (typeof CATALOG_SALE_MODES)[number]

export const CATALOG_PRODUCT_GROUPS = ['AO_DAI', 'PANTS', 'ACCESSORY', 'FOOTWEAR', 'MATERIAL'] as const
export type CatalogProductGroup = (typeof CATALOG_PRODUCT_GROUPS)[number]

export const CATALOG_DEFAULT_PAGE = 1
export const CATALOG_DEFAULT_LIMIT = 24
export const CATALOG_MAX_LIMIT = 100

export interface CatalogText {
  vi: string
  en: string
}

export type CatalogPaginationMeta = {
  page: number
  limit: number
  totalItems: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface CatalogVariant {
  size: string
  color: string | null
  price: number
  originalPrice?: number
  available: boolean
}

export interface CatalogProductColor {
  code?: string
  name: string
  nameEn?: string
  hex: string
  family?: string | null
  images: string[]
}

export interface CatalogProduct {
  slug: string
  code: string
  name: CatalogText
  description: CatalogText
  category: CatalogText & {
    slug: string
    parentSlug?: string | null
    group?: CatalogProductGroup
  }
  material: CatalogText & { code?: string | null }
  collectionSlugs: string[]
  price: number
  originalPrice?: number
  discountPercent?: number
  images: string[]
  primaryColorCode?: string | null
  colors: CatalogProductColor[]
  sizes: string[]
  saleMode: CatalogSaleMode
  isCustomFit?: boolean
  canTailor: boolean
  leadTimeDays?: number | null
  available: boolean
  totalStock?: number
  attributeCodes?: string[]
  soldCount: number
  ratingCount: number
  ratingAverage: number
  featured: boolean
  createdAt: string
}

export interface CatalogCollection {
  slug: string
  name: CatalogText
  description: CatalogText
  image: string | null
  featured: boolean
  status?: 'ACTIVE' | 'COMING_SOON'
  season?: CatalogText
  bannerImage?: string | null
  coverImageMobile?: string | null
  bannerImageMobile?: string | null
  accentColor?: string | null
  launchAt?: string | null
  endAt?: string | null
}

export interface CatalogSale {
  id: string
  name: CatalogText
  badge: CatalogText
  description: CatalogText
  endsAt: string
  countdown: boolean
}

export interface CatalogFilterCategoryChild {
  slug: string
  name: CatalogText
  description?: CatalogText
  image?: string | null
  count: number
}

export interface CatalogFilterCategory {
  slug: string
  group: CatalogProductGroup
  name: CatalogText
  description?: CatalogText
  image?: string | null
  count: number
  children: CatalogFilterCategoryChild[]
}

export interface CatalogFilterCollection {
  slug: string
  name: CatalogText
  count: number
  featured: boolean
  status: 'ACTIVE' | 'COMING_SOON'
}

export interface CatalogFilterColor {
  code: string
  name: CatalogText
  hex: string
  family: string | null
  count: number
}

export interface CatalogFilterMaterial {
  code: string
  name: CatalogText
  count: number
}

export interface CatalogFilterSize {
  value: string
  count: number
}

export interface CatalogFilterAttributeValue {
  code: string
  name: CatalogText
  imageUrl: string | null
  count: number
}

export interface CatalogFilterAttributeGroup {
  groupCode: string
  groupName: CatalogText
  icon: string | null
  allowMultiple: boolean
  applicableGroups?: CatalogProductGroup[]
  values: CatalogFilterAttributeValue[]
}

export interface CatalogFilters {
  categories: CatalogFilterCategory[]
  collections: CatalogFilterCollection[]
  colors: CatalogFilterColor[]
  materials: CatalogFilterMaterial[]
  sizes: CatalogFilterSize[]
  attributes: CatalogFilterAttributeGroup[]
  purchaseTypes: { ready: number; custom: number }
  saleModes: Record<CatalogSaleMode, number>
  priceRange: { min: number; max: number }
}

export interface CatalogListQuery {
  q?: string
  category?: string[]
  group?: CatalogProductGroup[]
  collection?: string[]
  saleMode?: CatalogSaleMode[]
  purchaseType?: CatalogPurchaseType[]
  color?: string[]
  material?: string[]
  size?: string[]
  attribute?: string[]
  minPrice?: number
  maxPrice?: number
  onSale?: boolean
  featured?: boolean
  inStock?: boolean
  sort?: CatalogSortOption
  page?: number
  limit?: number
  includeFilters?: boolean
}

export interface CatalogAppliedFilters {
  q: string | null
  category: string[]
  group: CatalogProductGroup[]
  collection: string[]
  saleMode: CatalogSaleMode[]
  purchaseType: CatalogPurchaseType[]
  color: string[]
  material: string[]
  size: string[]
  attribute: string[]
  minPrice: number | null
  maxPrice: number | null
  onSale: boolean | null
  featured: boolean | null
  inStock: boolean | null
  sort: CatalogSortOption
}

export const PRODUCT_REVIEW_SORT_OPTIONS = ['newest', 'highest', 'lowest', 'helpful'] as const
export type ProductReviewSortOption = (typeof PRODUCT_REVIEW_SORT_OPTIONS)[number]

export const HELPFUL_VOTE_VALUES = ['LIKE', 'DISLIKE'] as const
export type HelpfulVoteValue = (typeof HELPFUL_VOTE_VALUES)[number]

export const REVIEW_MEDIA_TYPES = ['IMAGE', 'VIDEO'] as const
export type ReviewMediaType = (typeof REVIEW_MEDIA_TYPES)[number]

export const PRODUCT_REVIEW_DEFAULT_LIMIT = 10
export const PRODUCT_REVIEW_MAX_LIMIT = 50
export const PRODUCT_REVIEW_MAX_MEDIA = 5

export interface CatalogReviewMedia {
  id: string
  type: ReviewMediaType
  url: string
  thumbnailUrl: string | null
}

export interface CatalogReviewReply {
  id: string
  author: string | null
  authorAvatar: string | null
  isShopReply: boolean
  content: string
  replyToAuthor: string | null
  replyToReplyId: string | null
  likeCount: number
  dislikeCount: number
  myVote: HelpfulVoteValue | null
  isMine: boolean
  createdAt: string
}

export interface CatalogReview {
  id: string
  author: string | null
  rating: number
  title: string | null
  content: string | null
  variant: string | null
  verified: boolean
  date: string
  images: string[]
  shopReply: string | null
}

export interface CatalogReviewItem {
  id: string
  author: string | null
  authorAvatar: string | null
  rating: number
  title: string | null
  content: string | null
  variant: string | null
  isCustomFit: boolean
  verified: boolean
  status: 'PENDING' | 'APPROVED'
  likeCount: number
  dislikeCount: number
  replyCount: number
  myVote: HelpfulVoteValue | null
  isMine: boolean
  createdAt: string
  media: CatalogReviewMedia[]
  replies: CatalogReviewReply[]
}

export interface CatalogReviewSummary {
  average: number
  totalCount: number
  withMediaCount: number
  verifiedCount: number
  breakdown: Record<'1' | '2' | '3' | '4' | '5', number>
}

export interface CatalogReviewEligibleOrderItem {
  orderItemId: string
  orderCode: string
  variantLabel: string | null
  isCustomFit: boolean
  deliveredAt: string
}

export interface CatalogReviewViewer {
  isAuthenticated: boolean
  canReview: boolean
  myPendingReviewCount: number
  eligibleOrderItems: CatalogReviewEligibleOrderItem[]
}

export interface PublicProductReviews {
  summary: CatalogReviewSummary
  reviews: CatalogReviewItem[]
  viewer: CatalogReviewViewer
}

export interface CatalogReviewListQuery {
  page?: number
  limit?: number
  rating?: number
  hasMedia?: boolean
  verifiedOnly?: boolean
  sort?: ProductReviewSortOption
}

export interface CreateProductReviewPayload {
  rating: number
  title?: string
  comment: string
  orderItemId?: string
  media?: Array<{
    type?: ReviewMediaType
    url: string
    thumbnailUrl?: string
  }>
}

export interface CreateProductReviewReplyPayload {
  content: string
  replyToReplyId?: string
}

export interface ProductReviewVotePayload {
  vote: HelpfulVoteValue | null
}

export interface ProductReviewVoteResult {
  targetId: string
  myVote: HelpfulVoteValue | null
  likeCount: number
  dislikeCount: number
}

export interface CatalogProductDetail {
  product: CatalogProduct
  variants: CatalogVariant[]
  care: CatalogText
  guide: CatalogText
  sizeGuide: {
    columns: string[]
    rows: { size: string; ranges: Record<string, { min: number | null; max: number | null }> }[]
  } | null
  related: CatalogProduct[]
  reviews: CatalogReview[]
  attributes: { id: string; label: CatalogText; value: CatalogText }[]
  setItems: { label: CatalogText; quantity: number }[]
}

export interface CatalogFiltersQuery {
  category?: string[]
  group?: CatalogProductGroup[]
  collection?: string[]
  onSale?: boolean
  inStock?: boolean
  includeEmpty?: boolean
}

export interface PublicProductFilters extends CatalogFilters {
  totalProducts: number
  sale: CatalogSale | null
}

export interface PublicCatalog {
  products: CatalogProduct[]
  collections: CatalogCollection[]
  sale: CatalogSale | null
  filters?: CatalogFilters
  appliedFilters?: CatalogAppliedFilters
}

export interface PublicStoreReview {
  id: string
  author: string
  role: CatalogText
  content: CatalogText
  image: string | null
  rating: number
}

export type ArticleContentBlock = { type: 'heading' | 'paragraph' | 'quote'; text: string }

/** Cùng định dạng với trình soạn bài: chữ thuần, tiêu đề ## và lời trích >. */
export function parseArticleContent(content: string): ArticleContentBlock[] {
  return content
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((raw): ArticleContentBlock => {
      const chunk = raw.trim()
      if (chunk.startsWith('## ')) return { type: 'heading', text: chunk.slice(3).trim() }
      if (chunk.startsWith('> ')) return { type: 'quote', text: chunk.replace(/^>\s?/gm, '').trim() }
      return { type: 'paragraph', text: chunk.replace(/\s*\n\s*/g, ' ') }
    })
    .filter(({ text }) => Boolean(text))
}

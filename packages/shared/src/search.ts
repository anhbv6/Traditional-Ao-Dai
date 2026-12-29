/**
 * Hợp đồng tìm kiếm toàn cục trên Header (`GET /api/search`) dùng chung FE ↔ BE.
 * Chỉ code thuần (không Express / Next / Prisma / Zod).
 */

export const SEARCH_MIN_LENGTH = 2
export const SEARCH_MAX_LENGTH = 120
export const SEARCH_DEFAULT_PRODUCT_LIMIT = 6
export const SEARCH_MAX_PRODUCT_LIMIT = 12

export interface SearchProductItem {
  slug: string
  code: string
  name: string
  categoryName: string
  materialName: string | null
  image: string | null
  price: number
  originalPrice?: number
  saleMode: 'SINGLE' | 'SET' | 'CUSTOM'
  isCustomFit: boolean
  available: boolean
}

export interface SearchCategoryItem {
  slug: string
  name: string
  parentName: string | null
  productCount: number
}

export interface SearchCollectionItem {
  slug: string
  name: string
  tagline: string | null
  coverImage: string | null
  status: 'ACTIVE' | 'COMING_SOON'
}

export interface SearchMaterialItem {
  code: string
  name: string
  origin: string | null
  coverImage: string | null
  availability: 'AVAILABLE' | 'LIMITED' | 'ON_REQUEST'
}

export interface SearchArticleItem {
  slug: string
  title: string
  categoryName: string | null
  thumbnail: string | null
}

export type SearchIntent =
  | { kind: 'ORDER_TRACKING'; code: string }
  | { kind: 'BESPOKE_CUSTOM' }

export interface HeaderSearchResponse {
  /** `discovery` khi chưa gõ đủ ký tự tối thiểu; `search` khi đã lọc theo từ khóa */
  mode: 'discovery' | 'search'
  query: string
  /** Ý định đặc biệt phát hiện từ từ khóa (VD mã đơn TC-... hoặc từ khóa may đo) */
  intent: SearchIntent | null
  /** Tổng số sản phẩm khớp toàn cửa hàng (để hiện nút "Xem tất cả X sản phẩm") */
  totalProducts: number
  /** Tổng số kết quả trên mọi nhóm */
  totalMatches: number
  products: SearchProductItem[]
  categories: SearchCategoryItem[]
  collections: SearchCollectionItem[]
  materials: SearchMaterialItem[]
  articles: SearchArticleItem[]
  /** Từ khóa gợi ý sinh từ dữ liệu thật (trending Redis 7 ngày + tín hiệu danh mục/BST/chất liệu) */
  popularKeywords: string[]
  /** Sản phẩm gợi ý (cá nhân hóa theo sở thích/lịch sử nếu có, hoặc chấm điểm tổng hợp nổi bật) */
  featuredProducts: SearchProductItem[]
  /** `true` khi `featuredProducts` đã được cá nhân hóa theo ngữ cảnh của khách */
  personalized: boolean
}

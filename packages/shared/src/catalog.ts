export interface CatalogText {
  vi: string
  en: string
}

export interface CatalogVariant {
  size: string
  color: string | null
  price: number
  originalPrice?: number
  available: boolean
}

export interface CatalogProduct {
  slug: string
  code: string
  name: CatalogText
  description: CatalogText
  category: CatalogText & { slug: string }
  material: CatalogText
  collectionSlugs: string[]
  price: number
  originalPrice?: number
  images: string[]
  colors: { name: string; hex: string; images: string[] }[]
  sizes: string[]
  saleMode: 'SINGLE' | 'SET' | 'CUSTOM'
  canTailor: boolean
  available: boolean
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
}

export interface CatalogSale {
  id: string
  name: CatalogText
  badge: CatalogText
  description: CatalogText
  endsAt: string
  countdown: boolean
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

export interface PublicCatalog {
  products: CatalogProduct[]
  collections: CatalogCollection[]
  sale: CatalogSale | null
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

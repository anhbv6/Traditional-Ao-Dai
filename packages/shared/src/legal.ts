export const LEGAL_DOCUMENT_SLUGS = ['terms', 'privacy'] as const
export type LegalDocumentSlug = (typeof LEGAL_DOCUMENT_SLUGS)[number]

export const LEGAL_DOCUMENT_LIMITS = {
  title: 160,
  subtitle: 400,
  content: 40_000,
} as const

export type LegalSectionBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }

export interface ParsedLegalSection {
  id: string
  title: string
  blocks: LegalSectionBlock[]
}

export interface LegacyLegalSection {
  id: string
  title: string
  paragraphs?: string[]
  items?: string[]
}

export interface PublicLegalDocument {
  slug: LegalDocumentSlug
  title: string
  subtitle: string
  content: string
  version: number
  effectiveDate: string | null
  updatedAt: string
}

/** Tạo định danh neo ASCII gọn từ tiêu đề mục (dùng cho mục lục `#id`) */
function slugifyHeading(text: string, fallbackIndex: number): string {
  const normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/^\d+[.)\s-]+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return normalized || `section-${fallbackIndex}`
}

/**
 * Tách nội dung văn bản pháp lý (markdown tối giản: `## Tiêu đề mục`, đoạn văn cách bởi dòng trống,
 * danh sách gạch đầu dòng `- `) thành các mục có neo `#id` để dựng mục lục và hiển thị đồng nhất.
 */
export function parseLegalContent(content: string): ParsedLegalSection[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const sections: ParsedLegalSection[] = []
  const usedIds = new Map<string, number>()

  let current: ParsedLegalSection | null = null
  let paragraphLines: string[] = []
  let listItems: string[] = []

  const flushParagraph = () => {
    if (!current || paragraphLines.length === 0) return
    const text = paragraphLines.join(' ').replace(/\s+/g, ' ').trim()
    if (text) current.blocks.push({ type: 'paragraph', text })
    paragraphLines = []
  }

  const flushList = () => {
    if (!current || listItems.length === 0) return
    current.blocks.push({ type: 'list', items: listItems })
    listItems = []
  }

  const ensureSection = (title: string) => {
    flushParagraph()
    flushList()
    const baseId = slugifyHeading(title, sections.length + 1)
    const count = usedIds.get(baseId) ?? 0
    usedIds.set(baseId, count + 1)
    const id = count === 0 ? baseId : `${baseId}-${count + 1}`
    current = { id, title, blocks: [] }
    sections.push(current)
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushParagraph()
      flushList()
      continue
    }

    if (trimmed.startsWith('## ')) {
      const heading = trimmed.slice(3).trim()
      if (heading) ensureSection(heading)
      continue
    }

    if (!current) {
      ensureSection('1')
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      flushParagraph()
      const item = trimmed.slice(2).trim()
      if (item) listItems.push(item)
      continue
    }

    flushList()
    paragraphLines.push(trimmed)
  }

  flushParagraph()
  flushList()

  return sections.filter((section) => section.blocks.length > 0 || section.title.trim().length > 0)
}

/** Chuyển cấu trúc mục tĩnh từ file i18n JSON sang dạng ParsedLegalSection dùng chung với API */
export function normalizeLegacyLegalSections(sections: readonly LegacyLegalSection[]): ParsedLegalSection[] {
  return sections.map((section) => {
    const blocks: LegalSectionBlock[] = []
    for (const paragraph of section.paragraphs ?? []) {
      const text = paragraph.trim()
      if (text) blocks.push({ type: 'paragraph', text })
    }
    const items = (section.items ?? []).map((item) => item.trim()).filter(Boolean)
    if (items.length > 0) {
      blocks.push({ type: 'list', items })
    }
    return { id: section.id, title: section.title, blocks }
  })
}

/** Chuyển cấu trúc mục tĩnh sang chuỗi markdown tối giản (dùng làm mẫu nạp nhanh trong Admin CMS) */
export function serializeLegalSectionsToMarkdown(sections: readonly LegacyLegalSection[]): string {
  return sections
    .map((section) => {
      const parts: string[] = [`## ${section.title}`]
      for (const paragraph of section.paragraphs ?? []) {
        const text = paragraph.trim()
        if (text) parts.push(text)
      }
      const items = (section.items ?? []).map((item) => item.trim()).filter(Boolean)
      if (items.length > 0) {
        parts.push(items.map((item) => `- ${item}`).join('\n'))
      }
      return parts.join('\n\n')
    })
    .join('\n\n')
}

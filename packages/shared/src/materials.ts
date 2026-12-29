/**
 * Hợp đồng chất liệu vải dùng chung admin (Prisma trực tiếp) ↔ Express (thư mục vải storefront).
 * Chỉ code thuần — tên hiển thị dịch theo mã ở phía web.
 */

/** Sợi dệt dùng trong thành phần vải */
export const FIBERS = [
  'SILK',
  'COTTON',
  'LINEN',
  'HEMP',
  'BAMBOO',
  'VISCOSE',
  'POLYESTER',
  'SPANDEX',
  'NYLON',
  'WOOL',
  'OTHER',
] as const
export type Fiber = (typeof FIBERS)[number]

/** Năm thanh đo vật lý chuẩn hóa 1–5 (thứ tự hiển thị cố định) */
export const MATERIAL_METRICS = ['stretch', 'thickness', 'drape', 'sheerness', 'sheen'] as const
export type MaterialMetric = (typeof MATERIAL_METRICS)[number]
export const METRIC_LEVELS = [1, 2, 3, 4, 5] as const
export type MaterialMetrics = Record<MaterialMetric, number | null>

export const SEASONS = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'] as const
export type Season = (typeof SEASONS)[number]

/** Ký hiệu bảo quản — mã lưu ở DB */
export const CARE_CODES = [
  'HAND_WASH',
  'MACHINE_GENTLE',
  'COLD_WATER',
  'NO_BLEACH',
  'NO_WRING',
  'DRY_SHADE',
  'IRON_LOW',
  'STEAM',
  'DRY_CLEAN',
  'STORE_HANGING',
] as const
export type CareCode = (typeof CARE_CODES)[number]

export type CompositionItem = { fiber: Fiber; percent: number }

export const MATERIAL_STATUSES = ['DRAFT', 'READY', 'PUBLISHED', 'PAUSED', 'DISCONTINUED'] as const
export type MaterialStatus = (typeof MATERIAL_STATUSES)[number]

/** Hồ sơ hoàn thiện hoặc đã công khai có thể được chọn cho nghiệp vụ mới. */
export function canUseMaterial(status: MaterialStatus): boolean {
  return status === 'READY' || status === 'PUBLISHED'
}

/** Các chất liệu đã gắn cho sản phẩm, gồm các món trong bộ. */
export function productMaterialIds(materialId: string | null, setItems: unknown): string[] {
  const ids = new Set<string>()
  if (materialId) ids.add(materialId)
  if (Array.isArray(setItems)) {
    for (const item of setItems as unknown[]) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const id = (item as Record<string, unknown>).materialId
      if (typeof id === 'string' && id) ids.add(id)
    }
  }
  return [...ids]
}

export type MaterialReadinessIssue = 'composition' | 'yield' | 'nameEn' | 'description' | 'descriptionEn' | 'image' | 'care'

/** Kiểm tra điều kiện vận hành và công khai từ dữ liệu chất liệu đã lưu. */
export function materialReadinessIssues(material: {
  composition: unknown
  metersPerTop: number | null
  metersPerPants: number | null
  nameEn: string | null
  description: string | null
  descriptionEn: string | null
  closeupImages: readonly string[]
  careCodes: readonly string[]
  careNote: string | null
  careNoteEn: string | null
}, status: MaterialStatus): MaterialReadinessIssue[] {
  if (!canUseMaterial(status)) return []
  const issues: MaterialReadinessIssue[] = []
  const validComposition = Array.isArray(material.composition) && material.composition.length > 0 && material.composition.every((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false
    const raw = item as Record<string, unknown>
    return isFiber(raw.fiber) && typeof raw.percent === 'number' && Number.isInteger(raw.percent) && raw.percent >= 1 && raw.percent <= 100
  })
  const composition = validComposition ? material.composition as CompositionItem[] : []
  if (!composition.length || composition.reduce((total, item) => total + item.percent, 0) !== 100 || new Set(composition.map((item) => item.fiber)).size !== composition.length) issues.push('composition')
  if (![material.metersPerTop, material.metersPerPants].some((quota) => quota !== null && quota >= 0.1 && quota <= 20)) issues.push('yield')
  if (status === 'PUBLISHED') {
    if (!material.nameEn?.trim()) issues.push('nameEn')
    if (!material.description?.trim()) issues.push('description')
    if (!material.descriptionEn?.trim()) issues.push('descriptionEn')
    if (!material.closeupImages.some((url) => url.trim())) issues.push('image')
    if (!material.careCodes.some(isCareCode) && !(material.careNote?.trim() && material.careNoteEn?.trim())) issues.push('care')
  }
  return issues
}

export function isFiber(value: unknown): value is Fiber {
  return typeof value === 'string' && (FIBERS as readonly string[]).includes(value)
}

export function isSeason(value: unknown): value is Season {
  return typeof value === 'string' && (SEASONS as readonly string[]).includes(value)
}

export function isCareCode(value: unknown): value is CareCode {
  return typeof value === 'string' && (CARE_CODES as readonly string[]).includes(value)
}

/**
 * Số thân áo còn may được từ các cây vải: tính TỪNG cây (vải khác cây khác màu/lô không ghép chung một thân áo).
 * Chưa có định mức thì trả null.
 */
export function topsFromRolls(
  rolls: { remainingMeters: number; metersPerTop?: number | null }[],
  defaultMetersPerTop: number | null
): number | null {
  let hasValidQuota = Boolean(defaultMetersPerTop && defaultMetersPerTop > 0)
  let total = 0
  for (const roll of rolls) {
    const quota = roll.metersPerTop && roll.metersPerTop > 0 ? roll.metersPerTop : defaultMetersPerTop
    if (quota && quota > 0) {
      hasValidQuota = true
      total += Math.floor(roll.remainingMeters / quota)
    }
  }
  return hasValidQuota ? total : null
}

// ─── Thư mục vải storefront ────────────────────────────────────────────────────

/**
 * Tình trạng vải công khai cho khách — KHÔNG lộ số mét tồn kho thật.
 * - AVAILABLE: còn đủ may nhiều áo · LIMITED: chỉ còn vài áo · ON_REQUEST: hết vải sẵn, tiệm đặt dệt theo yêu cầu
 */
export const MATERIAL_AVAILABILITIES = ['AVAILABLE', 'LIMITED', 'ON_REQUEST'] as const
export type MaterialAvailability = (typeof MATERIAL_AVAILABILITIES)[number]

/** Còn may được tối đa bấy nhiêu thân áo thì coi là "sắp hết" */
export const MATERIAL_LIMITED_TOPS = 3

/** Quy tình trạng công khai từ tồn kho (chưa có định mức thì chỉ xét còn cây vải hay không) */
export function resolveMaterialAvailability(rollCount: number, tops: number | null): MaterialAvailability {
  if (tops === null) return rollCount > 0 ? 'AVAILABLE' : 'ON_REQUEST'
  if (tops <= 0) return 'ON_REQUEST'
  return tops <= MATERIAL_LIMITED_TOPS ? 'LIMITED' : 'AVAILABLE'
}

/** Màu vải công khai trong thư mục vải (kèm mã màu hex & ảnh mẫu nếu admin đã gắn) */
export type MaterialSwatchDto = {
  id: string
  name: string
  hex: string | null
  image: string | null
  inStock: boolean
}

/** Một chất liệu trong thư mục vải — nội dung đã chọn theo ngôn ngữ yêu cầu */
export type PublicMaterialDto = {
  code: string
  name: string
  origin: string | null
  description: string | null
  composition: CompositionItem[]
  processSteps: { title: string; detail: string }[]
  closeupImages: string[]
  videoUrl: string | null
  metrics: MaterialMetrics
  seasons: Season[]
  careCodes: CareCode[]
  careNote: string | null
  widthCm: number | null
  availability: MaterialAvailability
  /** Các màu đang có sẵn (tên chuỗi, giữ tương thích ngược) */
  colors: string[]
  /** Bảng màu đầy đủ (tên + mã hex + ảnh mẫu theo màu + còn vải sẵn hay không) */
  swatches: MaterialSwatchDto[]
}

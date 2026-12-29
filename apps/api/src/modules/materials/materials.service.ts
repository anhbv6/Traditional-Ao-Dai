import { prisma, type Prisma } from '@repo/db'
import { pickLocalized, type Locale } from '@repo/shared'
import {
  isCareCode,
  isFiber,
  isSeason,
  resolveMaterialAvailability,
  topsFromRolls,
  type CompositionItem,
  type MaterialSwatchDto,
  type PublicMaterialDto,
} from '@repo/shared/materials'

/** JSON trong DB có thể bị sửa tay — chỉ giữ phần tử đúng dạng */
function parseComposition(value: Prisma.JsonValue): CompositionItem[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return []
    const { fiber, percent } = item as Record<string, unknown>
    return isFiber(fiber) && typeof percent === 'number' ? [{ fiber, percent }] : []
  })
}

function parseSteps(value: Prisma.JsonValue, locale: Locale): PublicMaterialDto['processSteps'] {
  if (!Array.isArray(value)) return []
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return []
    const raw = item as Record<string, unknown>
    const step = { title: text(raw.title), titleEn: text(raw.titleEn), detail: text(raw.detail), detailEn: text(raw.detailEn) }
    if (!step.title) return []
    return [{ title: pickLocalized(step, 'title', locale), detail: pickLocalized(step, 'detail', locale) }]
  })
}

/** Đọc ảnh mẫu từng màu (`[{ colorId, image, images }]`) an toàn từ JSON */
function parseColorImageMap(value: Prisma.JsonValue): Map<string, string> {
  const map = new Map<string, string>()
  if (!Array.isArray(value)) return map
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const raw = item as Record<string, unknown>
    const colorId = typeof raw.colorId === 'string' ? raw.colorId : ''
    if (!colorId) continue
    const image =
      typeof raw.image === 'string' && raw.image.trim()
        ? raw.image.trim()
        : Array.isArray(raw.images)
          ? raw.images.find((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim()))?.trim() ?? ''
          : ''
    if (image) map.set(colorId, image)
  }
  return map
}

/**
 * Thư mục vải công khai: chất liệu đã công khai, nội dung theo ngôn ngữ.
 * Tồn kho chỉ quy về tình trạng (còn / sắp hết / đặt dệt) — không trả số mét thật.
 */
export async function listPublicMaterials(locale: Locale): Promise<PublicMaterialDto[]> {
  const [materials, colorValues] = await Promise.all([
    prisma.material.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: {
        code: true,
        name: true,
        nameEn: true,
        origin: true,
        originEn: true,
        description: true,
        descriptionEn: true,
        colorIds: true,
        colorImages: true,
        composition: true,
        processSteps: true,
        closeupImages: true,
        videoUrl: true,
        stretch: true,
        thickness: true,
        drape: true,
        sheerness: true,
        sheen: true,
        seasons: true,
        careCodes: true,
        careNote: true,
        careNoteEn: true,
        metersPerTop: true,
        fabrics: {
          where: { isActive: true, remainingMeters: { gt: 0 } },
          orderBy: { remainingMeters: 'desc' },
          select: {
            remainingMeters: true,
            widthCm: true,
            colorValue: { select: { id: true, name: true, nameEn: true, hex: true } },
          },
        },
      },
    }),
    prisma.attributeValue.findMany({
      where: { group: { code: 'COLOR' }, isActive: true },
      select: { id: true, name: true, nameEn: true, hex: true },
    }),
  ])

  const colorMap = new Map(colorValues.map((c) => [c.id, c]))

  return materials.map((material) => {
    const rolls = material.fabrics.map((fabric) => ({
      colorId: fabric.colorValue?.id ?? null,
      color: fabric.colorValue ? pickLocalized(fabric.colorValue, 'name', locale) : null,
      hex: fabric.colorValue?.hex ?? null,
      remainingMeters: Number(fabric.remainingMeters),
      widthCm: fabric.widthCm,
      metersPerTop: null,
    }))

    const inStockColorIds = new Set(rolls.flatMap((roll) => (roll.colorId ? [roll.colorId] : [])))
    const colorImageMap = parseColorImageMap(material.colorImages)

    // Ưu tiên bảng màu chuẩn từ hồ sơ chất liệu (kèm ảnh mẫu từng màu), bổ sung thêm màu từ cây vải đang có nếu thiếu
    const swatchMap = new Map<string, MaterialSwatchDto>()
    for (const colorId of material.colorIds) {
      const attr = colorMap.get(colorId)
      if (!attr) continue
      const name = pickLocalized(attr, 'name', locale).trim()
      if (!name) continue
      swatchMap.set(colorId, {
        id: colorId,
        name,
        hex: attr.hex ?? null,
        image: colorImageMap.get(colorId) ?? null,
        inStock: inStockColorIds.has(colorId),
      })
    }
    for (const roll of rolls) {
      if (!roll.colorId || !roll.color || swatchMap.has(roll.colorId)) continue
      const name = roll.color.trim()
      if (!name) continue
      swatchMap.set(roll.colorId, {
        id: roll.colorId,
        name,
        hex: roll.hex,
        image: colorImageMap.get(roll.colorId) ?? null,
        inStock: true,
      })
    }

    const swatches = [...swatchMap.values()]
    const metersPerTop = material.metersPerTop === null ? null : Number(material.metersPerTop)
    const tops = topsFromRolls(rolls, metersPerTop)
    const widthCm = rolls.find((roll) => roll.widthCm !== null)?.widthCm ?? null
    const colors = [...new Set(rolls.flatMap((roll) => (roll.color ? [roll.color.trim()] : [])).filter(Boolean))]

    return {
      code: material.code,
      name: pickLocalized(material, 'name', locale),
      origin: pickLocalized(material, 'origin', locale),
      description: pickLocalized(material, 'description', locale),
      composition: parseComposition(material.composition),
      processSteps: parseSteps(material.processSteps, locale),
      closeupImages: material.closeupImages,
      videoUrl: material.videoUrl,
      metrics: {
        stretch: material.stretch,
        thickness: material.thickness,
        drape: material.drape,
        sheerness: material.sheerness,
        sheen: material.sheen,
      },
      seasons: material.seasons.filter(isSeason),
      careCodes: material.careCodes.filter(isCareCode),
      careNote: pickLocalized(material, 'careNote', locale),
      widthCm,
      availability: resolveMaterialAvailability(rolls.length, tops),
      colors,
      swatches,
    }
  })
}

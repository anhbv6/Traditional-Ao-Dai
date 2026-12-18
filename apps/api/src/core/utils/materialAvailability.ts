import { prisma, type Prisma } from '@repo/db'
import { productMaterialIds } from '@repo/shared/materials'

type MaterialRefs = { materialId: string | null; setItems: unknown }

/** Reads all usable material IDs for a batch of products in one query. */
export async function readUsableProductMaterials(products: readonly MaterialRefs[], db: Pick<Prisma.TransactionClient, 'material'> = prisma): Promise<Set<string>> {
  const ids = [...new Set(products.flatMap((product) => productMaterialIds(product.materialId, product.setItems)))]
  if (!ids.length) return new Set()
  const materials = await db.material.findMany({ where: { id: { in: ids }, status: { in: ['READY', 'PUBLISHED'] } }, select: { id: true } })
  return new Set(materials.map(({ id }) => id))
}

/** Existing ready-to-wear stock is independent of material status; tailoring requires available materials. */
export function productMaterialsUsable(product: MaterialRefs, usableIds: ReadonlySet<string>): boolean {
  return productMaterialIds(product.materialId, product.setItems).every((id) => usableIds.has(id))
}

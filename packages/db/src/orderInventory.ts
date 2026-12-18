import type { Prisma } from '@prisma/client'

/** Yêu cầu còn chờ quyết định hoặc đã duyệt hoàn tiền nhưng chưa ghi nhận thực chi. */
export const OPEN_APPROVAL_WHERE = {
  OR: [{ status: 'PENDING' }, { status: 'APPROVED', actionType: 'REFUND', executedAt: null }],
} satisfies Prisma.ApprovalRequestWhereInput

/** Hủy đơn chưa thu tiền và giải phóng các lượt giữ trong cùng transaction. */
export async function cancelUnpaidOrder(tx: Prisma.TransactionClient, orderId: string, releasedAt: Date): Promise<boolean> {
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      orderStatus: true, paidAmount: true, stockReserved: true, voucherId: true,
      items: { select: { productId: true, variantId: true, quantity: true, isCustomFit: true, saleEventId: true }, orderBy: { id: 'asc' } },
    },
  })
  if (!order || !['PENDING', 'CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP'].includes(order.orderStatus) || order.paidAmount.gt(0)) return false
  await tx.order.update({
    where: { id: orderId },
    data: { orderStatus: 'CANCELLED', stockReserved: false, stockReleasedAt: order.stockReserved ? releasedAt : null, reservationExpiresAt: null },
  })
  if (order.stockReserved) {
    for (const item of [...order.items].sort((a, b) => (a.variantId ?? '').localeCompare(b.variantId ?? ''))) {
      if (!item.isCustomFit && item.variantId) {
        await tx.productVariant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } })
      }
    }
  }
  if (order.voucherId) {
    await tx.voucher.updateMany({ where: { id: order.voucherId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } })
  }
  for (const item of order.items) {
    if (item.saleEventId) {
      await tx.saleEventProduct.updateMany({
        where: { saleEventId: item.saleEventId, productId: item.productId, sold: { gte: item.quantity } },
        data: { sold: { decrement: item.quantity } },
      })
    }
  }
  return true
}

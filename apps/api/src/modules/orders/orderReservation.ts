import { prisma, cancelUnpaidOrder, OPEN_APPROVAL_WHERE } from '@repo/db'

/** Giải phóng đơn online mới đã hết hạn giữ hàng, chưa thu tiền và chưa được xác nhận. */
export async function expireUnpaidReservations(now = new Date()): Promise<void> {
  const pending = await prisma.approvalRequest.findMany({ where: { ...OPEN_APPROVAL_WHERE, targetId: { not: null } }, select: { targetId: true } })
  const candidates = await prisma.order.findMany({
    where: { orderStatus: 'PENDING', paidAmount: 0, reservationExpiresAt: { lte: now }, id: { notIn: pending.flatMap((request) => request.targetId ? [request.targetId] : []) } },
    select: { id: true },
    orderBy: { reservationExpiresAt: 'asc' },
    take: 50,
  })
  for (const { id } of candidates) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`
      const order = await tx.order.findUnique({ where: { id }, select: { orderStatus: true, paidAmount: true, reservationExpiresAt: true } })
      if (!order || order.orderStatus !== 'PENDING' || order.paidAmount.gt(0) || !order.reservationExpiresAt || order.reservationExpiresAt > now) return
      const pending = await tx.approvalRequest.findFirst({ where: { targetId: id, ...OPEN_APPROVAL_WHERE }, select: { id: true } })
      if (pending) return
      if (await cancelUnpaidOrder(tx, id, now)) {
        await tx.auditLog.create({ data: { action: 'ORDER_RESERVATION_EXPIRED', targetType: 'ORDER', targetId: id, metadata: { expiredAt: now.toISOString() } } })
      }
    })
  }
}

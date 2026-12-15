import { toVnd } from "@repo/shared";
import { type Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import { type AdminVoucher, type AdminVouchersData, type VoucherEditorData } from "../types/vouchers.types";

const voucherSelect = {
  id: true,
  code: true,
  description: true,
  descriptionEn: true,
  discountType: true,
  value: true,
  minOrderValue: true,
  maxDiscount: true,
  usageLimit: true,
  usedCount: true,
  perCustomerLimit: true,
  excludeCustom: true,
  startDate: true,
  endDate: true,
  isActive: true,
  createdAt: true,
  _count: { select: { orders: true } },
} satisfies Prisma.VoucherSelect;

export function toAdminVoucher(voucher: Prisma.VoucherGetPayload<{ select: typeof voucherSelect }>): AdminVoucher {
  return {
    id: voucher.id,
    code: voucher.code,
    description: voucher.description,
    descriptionEn: voucher.descriptionEn,
    discountType: voucher.discountType,
    // % giữ số lẻ (VD 7.5%), tiền quy về số nguyên VND
    value: voucher.discountType === "PERCENTAGE" ? Number(voucher.value) : toVnd(voucher.value),
    minOrderValue: voucher.minOrderValue === null ? null : toVnd(voucher.minOrderValue),
    maxDiscount: voucher.maxDiscount === null ? null : toVnd(voucher.maxDiscount),
    usageLimit: voucher.usageLimit,
    usedCount: voucher.usedCount,
    perCustomerLimit: voucher.perCustomerLimit,
    excludeCustom: voucher.excludeCustom,
    startDate: voucher.startDate.toISOString(),
    endDate: voucher.endDate.toISOString(),
    isActive: voucher.isActive,
    ordersCount: voucher._count.orders,
    createdAt: voucher.createdAt.toISOString(),
  };
}

export { voucherSelect };

/** Toàn bộ coupon, mới tạo trước */
export async function getAdminVouchersQuery(): Promise<AdminVouchersData> {
  const vouchers = await prisma.voucher.findMany({ select: voucherSelect, orderBy: { createdAt: "desc" } });
  return { vouchers: vouchers.map(toAdminVoucher), now: new Date().toISOString() };
}

/** Coupon để soạn kèm 10 đơn mới nhất & tổng tiền đã giảm (null = tạo mới; id không tồn tại → null để page trả 404) */
export async function getVoucherEditorQuery(voucherId: string | null): Promise<VoucherEditorData | null> {
  const now = new Date().toISOString();
  if (!voucherId) return { voucher: null, recentOrders: [], totalDiscountGiven: 0, now };

  const [voucher, orders, discountSum] = await Promise.all([
    prisma.voucher.findUnique({ where: { id: voucherId }, select: voucherSelect }),
    prisma.order.findMany({
      where: { voucherId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        discountAmount: true,
        totalAmount: true,
        orderStatus: true,
        createdAt: true,
      },
    }),
    prisma.order.aggregate({
      where: { voucherId, orderStatus: { notIn: ["CANCELLED", "REFUNDED"] } },
      _sum: { discountAmount: true },
    }),
  ]);

  if (!voucher) return null;

  return {
    voucher: toAdminVoucher(voucher),
    recentOrders: orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      discountAmount: toVnd(order.discountAmount),
      totalAmount: toVnd(order.totalAmount),
      orderStatus: order.orderStatus,
      createdAt: order.createdAt.toISOString(),
    })),
    totalDiscountGiven: discountSum._sum.discountAmount ? toVnd(discountSum._sum.discountAmount) : 0,
    now,
  };
}

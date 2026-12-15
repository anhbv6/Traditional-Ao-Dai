import { toVnd } from "@repo/shared";
import { type Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import { type AfterSalesTicket, type ReturnsDeskData } from "../types/returns.types";

const returnTicketSelect = {
  id: true,
  code: true,
  service: true,
  reason: true,
  description: true,
  status: true,
  orderCode: true,
  productName: true,
  variantName: true,
  image: true,
  isCustomFit: true,
  itemPrice: true,
  customerName: true,
  customerPhone: true,
  handover: true,
  trackingCode: true,
  appointmentAt: true,
  fee: true,
  photoCount: true,
  deliveredAt: true,
  createdAt: true,
  events: {
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      kind: true,
      note: true,
      actorName: true,
      createdAt: true,
    },
  },
} satisfies Prisma.ReturnTicketSelect;

type ReturnTicketRow = Prisma.ReturnTicketGetPayload<{ select: typeof returnTicketSelect }>;

export function toAfterSalesTicket(row: ReturnTicketRow): AfterSalesTicket {
  return {
    id: row.id,
    code: row.code,
    service: row.service,
    reason: row.reason,
    description: row.description,
    status: row.status,
    orderCode: row.orderCode,
    productName: row.productName,
    variantName: row.variantName,
    image: row.image,
    isCustomFit: row.isCustomFit,
    itemPrice: toVnd(row.itemPrice),
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    handover: row.handover,
    trackingCode: row.trackingCode,
    appointmentAt: row.appointmentAt ? row.appointmentAt.toISOString() : null,
    fee: toVnd(row.fee),
    photoCount: row.photoCount,
    deliveredAt: row.deliveredAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    events: row.events.map((event) => ({
      id: event.id,
      kind: event.kind,
      note: event.note,
      actorName: event.actorName,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

export { returnTicketSelect };

/** Toàn bộ phiếu bảo hành & hoàn trả từ DB kèm nhật ký xử lý */
export async function getAdminReturnsDeskQuery(): Promise<ReturnsDeskData> {
  const rows = await prisma.returnTicket.findMany({
    select: returnTicketSelect,
    orderBy: { createdAt: "desc" },
  });
  return {
    tickets: rows.map(toAfterSalesTicket),
    now: new Date().toISOString(),
  };
}

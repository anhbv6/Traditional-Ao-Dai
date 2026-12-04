import "server-only";
import { prisma } from "../../../core/server/db.server";
import { initialShippingPayment } from "../data/shippingPayment.defaults";
import { settingsSchema } from "../schemas/settings.schemas";

export async function getShippingPaymentSettings() {
  const data = initialShippingPayment();
  const row = await prisma.shippingPaymentPolicy.findUnique({ where: { id: 1 } });
  if (!row) return data;
  return { ...data, settings: settingsSchema.parse(row.settings), version: row.version,
    updatedAt: row.updatedAt.toISOString(), updatedBy: row.updatedBy };
}

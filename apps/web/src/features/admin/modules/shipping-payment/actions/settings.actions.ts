"use server";

import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { saveSchema } from "../schemas/settings.schemas";

class VersionConflict extends Error {}

export async function saveShippingPaymentSettings(raw: unknown) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.shippingPayment);
  if (!auth.success) return auth;
  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) return { success: false as const, error: "SHIPPING_PAYMENT_INVALID" };
  const { version, settings } = parsed.data;
  const updatedAt = new Date();
  const updatedBy = auth.user.name || auth.user.email || auth.user.id;
  const data = { version: version + 1, settings, updatedAt, updatedBy };
  try {
    await prisma.$transaction(async (tx) => {
      const result = version === 0
        ? await tx.shippingPaymentPolicy.createMany({ data: [{ id: 1, ...data }], skipDuplicates: true })
        : await tx.shippingPaymentPolicy.updateMany({ where: { id: 1, version }, data });
      if (result.count !== 1) throw new VersionConflict();
      await tx.auditLog.create({ data: { actorId: auth.user.id, action: "SHIPPING_PAYMENT_UPDATED", targetType: "SHIPPING_PAYMENT", targetId: "1", metadata: { version: data.version } } });
    });
    return { success: true as const, version: data.version, at: updatedAt.toISOString(), by: updatedBy };
  } catch (error) {
    if (error instanceof VersionConflict) return { success: false as const, error: "SHIPPING_PAYMENT_CONFLICT" };
    console.error("Shipping policy save failed", error);
    return { success: false as const, error: "SHIPPING_PAYMENT_SAVE_FAILED" };
  }
}

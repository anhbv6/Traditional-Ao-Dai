"use server";

import { z } from "zod";
import { prisma } from "../../../core/server/db.server";
import { parseActionInput } from "../../../core/server/actionInput";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { fetchProvinceWards } from "../queries/provincesApi.server";
import { fetchVietQrBanks } from "../queries/vietqrBanks.server";
import { fetchCountryStates, fetchStateCities } from "../queries/worldLocations.server";
import { saveSchema } from "../schemas/settings.schemas";

class VersionConflict extends Error {}

const provinceWardsInputSchema = z.object({
  apiCode: z.number().int().positive().max(999),
});

const countryStatesInputSchema = z.object({
  countryCode: z.string().trim().regex(/^[A-Za-z]{2}$/),
});

const stateCitiesInputSchema = z.object({
  countryCode: z.string().trim().regex(/^[A-Za-z]{2}$/),
  stateCode: z.string().trim().min(1).max(20),
});

/** Tải lại danh sách ngân hàng 100% từ API VietQR khi người dùng bấm thử lại */
export async function refreshVietQrBanksAction() {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.shippingPayment);
  if (!auth.success) return auth;
  const result = await fetchVietQrBanks(true);
  if (result.failed) return { success: false as const, error: "BANKS_LOAD_FAILED" };
  return { success: true as const, data: result.banks };
}

/** Lấy danh sách Phường/Xã/Đặc khu (2 cấp) theo mã tỉnh từ provinces.open-api.vn v2 */
export async function getProvinceWardsAction(raw: z.input<typeof provinceWardsInputSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.shippingPayment);
  if (!auth.success) return auth;
  const input = parseActionInput(provinceWardsInputSchema, raw);
  if (!input.success) return input;
  try {
    const wards = await fetchProvinceWards(input.data.apiCode);
    return { success: true as const, data: wards };
  } catch (error) {
    console.error("Không tải được danh sách phường/xã:", error);
    return { success: false as const, error: "PROVINCE_WARDS_LOAD_FAILED" };
  }
}

/** Lấy danh sách Bang / Tỉnh của một quốc gia từ @countrystatecity/countries */
export async function getCountryStatesAction(raw: z.input<typeof countryStatesInputSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.shippingPayment);
  if (!auth.success) return auth;
  const input = parseActionInput(countryStatesInputSchema, raw);
  if (!input.success) return input;
  try {
    const states = await fetchCountryStates(input.data.countryCode);
    return { success: true as const, data: states };
  } catch (error) {
    console.error("Không tải được danh sách bang/tỉnh:", error);
    return { success: false as const, error: "WORLD_STATES_LOAD_FAILED" };
  }
}

/** Lấy danh sách Thành phố theo Quốc gia + Bang/Tỉnh từ @countrystatecity/countries */
export async function getStateCitiesAction(raw: z.input<typeof stateCitiesInputSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.shippingPayment);
  if (!auth.success) return auth;
  const input = parseActionInput(stateCitiesInputSchema, raw);
  if (!input.success) return input;
  try {
    const cities = await fetchStateCities(input.data.countryCode, input.data.stateCode);
    return { success: true as const, data: cities };
  } catch (error) {
    console.error("Không tải được danh sách thành phố:", error);
    return { success: false as const, error: "WORLD_CITIES_LOAD_FAILED" };
  }
}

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

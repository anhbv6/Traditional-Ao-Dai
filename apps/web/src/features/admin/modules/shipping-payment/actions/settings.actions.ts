"use server";

import { revalidatePath, updateTag } from "next/cache";
import { STOREFRONT_SETTINGS_TAG } from "@/lib/storefront-settings.server";
import { z } from "zod";
import { type Prisma } from "@repo/db";
import { prisma } from "../../../core/server/db.server";
import { parseActionInput } from "../../../core/server/actionInput";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { getAuditIpAddress } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import {
  applyPartnerMasks,
  decryptPartnerToken,
  mergeEncryptedSecrets,
  readEncryptedSecrets,
  testPartnerConnection,
} from "../queries/partnerToken.server";
import { fetchProvinceWards } from "../queries/provincesApi.server";
import { fetchVietQrBanks } from "../queries/vietqrBanks.server";
import { fetchCountryStates, fetchStateCities } from "../queries/worldLocations.server";
import { saveSchema, testPartnerSchema } from "../schemas/settings.schemas";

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

/** Kiểm tra token kết nối đối tác vận chuyển (dùng token vừa nhập hoặc token đang lưu trong DB) */
export async function testShippingPartnerAction(raw: z.input<typeof testPartnerSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.shippingPayment);
  if (!auth.success) return auth;
  const input = parseActionInput(testPartnerSchema, raw);
  if (!input.success) return input;

  let token = input.data.token?.trim() ?? "";
  if (!token) {
    const existing = await prisma.shippingPaymentPolicy.findUnique({ where: { id: 1 }, select: { settings: true } });
    const encrypted = readEncryptedSecrets(existing?.settings)[input.data.code];
    token = (encrypted ? decryptPartnerToken(encrypted) : null) ?? "";
  }
  if (!token) return { success: false as const, error: "PARTNER_TOKEN_REQUIRED" };

  const result = await testPartnerConnection({
    code: input.data.code,
    token,
    shopId: input.data.shopId,
    sandbox: input.data.sandbox,
  });
  if (!result.ok) return { success: false as const, error: "PARTNER_TEST_FAILED" };
  return {
    success: true as const,
    data: { shopName: result.shopName, shopId: result.shopId },
  };
}

export async function saveShippingPaymentSettings(raw: unknown) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.shippingPayment);
  if (!auth.success) return auth;
  const parsed = parseActionInput(saveSchema, raw);
  if (!parsed.success) return { success: false as const, error: "SHIPPING_PAYMENT_INVALID" };
  const { version, settings, tokenUpdates } = parsed.data;
  const updatedAt = new Date();
  const updatedBy = auth.user.name || auth.user.email || auth.user.id;

  try {
    const ipAddress = await getAuditIpAddress();
    const saved = await prisma.$transaction(async (tx) => {
      const existingRow = await tx.shippingPaymentPolicy.findUnique({ where: { id: 1 }, select: { settings: true } });
      const mergedSecrets = mergeEncryptedSecrets(readEncryptedSecrets(existingRow?.settings), tokenUpdates);
      const sanitizedSettings = applyPartnerMasks(settings, mergedSecrets);
      const storedPayload = {
        ...sanitizedSettings,
        _partnerSecrets: mergedSecrets,
      } as unknown as Prisma.InputJsonValue;

      const data = { version: version + 1, settings: storedPayload, updatedAt, updatedBy };
      const result =
        version === 0
          ? await tx.shippingPaymentPolicy.createMany({ data: [{ id: 1, ...data }], skipDuplicates: true })
          : await tx.shippingPaymentPolicy.updateMany({ where: { id: 1, version }, data });
      if (result.count !== 1) throw new VersionConflict();
      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          action: "SHIPPING_PAYMENT_UPDATED",
          targetType: "SHIPPING_PAYMENT",
          targetId: "1",
          metadata: { version: data.version },
          ipAddress,
        },
      });
      return { version: data.version, partners: sanitizedSettings.partners };
    });
    updateTag(STOREFRONT_SETTINGS_TAG);
    revalidatePath("/", "layout");
    revalidatePath("/[locale]/admin/settings/shipping-payment", "page");
    revalidatePath("/[locale]/admin/settings/general", "page");
    return {
      success: true as const,
      data: {
        version: saved.version,
        at: updatedAt.toISOString(),
        by: updatedBy,
        partners: saved.partners,
      },
    };
  } catch (error) {
    if (error instanceof VersionConflict) return { success: false as const, error: "SHIPPING_PAYMENT_CONFLICT" };
    console.error("Shipping policy save failed", error);
    return { success: false as const, error: "SHIPPING_PAYMENT_SAVE_FAILED" };
  }
}

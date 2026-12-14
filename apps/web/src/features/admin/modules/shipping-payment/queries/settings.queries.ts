import "server-only";
import { prisma } from "../../../core/server/db.server";
import { initialShippingPayment } from "../data/shippingPayment.defaults";
import { settingsSchema } from "../schemas/settings.schemas";
import { fetchVietnamProvinces } from "./provincesApi.server";
import { fetchVietQrBanks } from "./vietqrBanks.server";
import { fetchWorldCountries } from "./worldLocations.server";

export async function getShippingPaymentSettings() {
  const data = initialShippingPayment();
  const [row, bankResult, provinces, countries] = await Promise.all([
    prisma.shippingPaymentPolicy.findUnique({ where: { id: 1 } }),
    fetchVietQrBanks(),
    fetchVietnamProvinces(),
    fetchWorldCountries(),
  ]);
  const shared = {
    banks: bankResult.banks,
    banksLoadFailed: bankResult.failed,
    provinces,
    countries,
  };
  if (!row) return { ...data, ...shared };
  return {
    ...data,
    ...shared,
    settings: settingsSchema.parse(row.settings),
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy,
  };
}

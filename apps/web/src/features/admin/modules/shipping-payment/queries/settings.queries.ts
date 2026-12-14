import "server-only";
import { prisma } from "../../../core/server/db.server";
import { initialShippingPayment } from "../data/shippingPayment.defaults";
import { settingsSchema } from "../schemas/settings.schemas";
import {
  type ShippingPaymentSettings,
  type ShopDeliveryBranchRule,
  type StoreAddressSummary,
  type StoreLocationSummary,
} from "../types/shippingPayment.types";
import { applyPartnerMasks, readEncryptedSecrets } from "./partnerToken.server";
import { fetchVietnamProvinces } from "./provincesApi.server";
import { fetchVietQrBanks } from "./vietqrBanks.server";
import { fetchWorldCountries } from "./worldLocations.server";

function extractStoreAddress(raw: unknown): StoreAddressSummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const brand = (raw as Record<string, unknown>).brand;
  if (!brand || typeof brand !== "object" || Array.isArray(brand)) return null;
  const record = brand as Record<string, unknown>;
  const str = (key: string) => (typeof record[key] === "string" ? record[key] : "");
  const summary: StoreAddressSummary = {
    nameVi: str("nameVi"),
    nameEn: str("nameEn"),
    addressVi: str("addressVi"),
    addressEn: str("addressEn"),
    workingHoursVi: str("workingHoursVi"),
    workingHoursEn: str("workingHoursEn"),
    hotline: str("hotline"),
  };
  return summary.addressVi || summary.addressEn || summary.nameVi ? summary : null;
}

function extractStoreLocations(raw: unknown, fallbackAddress: StoreAddressSummary | null): StoreLocationSummary[] {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const brand = (raw as Record<string, unknown>).brand;
    if (brand && typeof brand === "object" && !Array.isArray(brand)) {
      const rawLocations = (brand as Record<string, unknown>).locations;
      if (Array.isArray(rawLocations) && rawLocations.length > 0) {
        const items: StoreLocationSummary[] = [];
        for (const entry of rawLocations) {
          if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
          const record = entry as Record<string, unknown>;
          const str = (key: string) => (typeof record[key] === "string" ? record[key].trim() : "");
          const id = str("id");
          if (!id) continue;
          // Chỉ đưa các cơ sở đang hoạt động sang cấu hình Nhận tại tiệm & Tiệm tự giao
          if (record.isActive === false && !record.isPrimary) continue;
          const provinceCode = str("provinceCode");
          const provinceName = str("provinceName");
          const wardName = str("wardName");
          const streetVi = str("streetVi");
          const streetEn = str("streetEn");
          const addressVi = [streetVi, wardName, provinceName].filter(Boolean).join(", ");
          const addressEn = [streetEn || streetVi, wardName, provinceName].filter(Boolean).join(", ");
          items.push({
            id,
            nameVi: str("nameVi"),
            nameEn: str("nameEn"),
            provinceCode,
            provinceName,
            addressVi,
            addressEn,
            isPrimary: Boolean(record.isPrimary),
          });
        }
        if (items.length > 0) return items;
      }
    }
  }
  if (fallbackAddress && (fallbackAddress.addressVi || fallbackAddress.addressEn)) {
    return [
      {
        id: "loc-main",
        nameVi: fallbackAddress.nameVi || "Showroom chính",
        nameEn: fallbackAddress.nameEn || "Main Atelier",
        provinceCode: "",
        provinceName: "",
        addressVi: fallbackAddress.addressVi,
        addressEn: fallbackAddress.addressEn,
        isPrimary: true,
      },
    ];
  }
  return [];
}

/** Đồng bộ số lượng cấu hình Tiệm tự giao khớp đúng với danh sách cơ sở hiện có ở Thiết lập chung */
function syncShopDeliveryBranches(
  settings: ShippingPaymentSettings,
  storeLocations: StoreLocationSummary[]
): ShippingPaymentSettings {
  if (storeLocations.length === 0) return settings;
  const existingByLocation = new Map(settings.shopDelivery.branches.map((branch) => [branch.locationId, branch]));
  const legacy = settings.shopDelivery;
  const branches: ShopDeliveryBranchRule[] = storeLocations.map((loc, index) => {
    const existing = existingByLocation.get(loc.id);
    if (existing) {
      const targetProvince = loc.provinceCode || existing.provinceCode;
      const provinceChanged = Boolean(loc.provinceCode && existing.provinceCode && loc.provinceCode !== existing.provinceCode);
      return {
        ...existing,
        provinceCode: targetProvince,
        wardCodes: provinceChanged ? [] : existing.wardCodes,
      };
    }
    const useLegacy = index === 0 && settings.shopDelivery.branches.length === 0;
    return {
      locationId: loc.id,
      enabled: true,
      provinceCode: loc.provinceCode || (useLegacy ? legacy.provinceCode : ""),
      wardCodes: useLegacy && (!loc.provinceCode || loc.provinceCode === legacy.provinceCode) ? legacy.wardCodes : [],
      fee: legacy.fee,
      extraItemFee: legacy.extraItemFee,
      etaMinDays: legacy.etaMinDays,
      etaMaxDays: legacy.etaMaxDays,
      freeShipEligible: legacy.freeShipEligible,
      note: legacy.note,
    };
  });
  return {
    ...settings,
    shopDelivery: {
      ...settings.shopDelivery,
      branches,
    },
  };
}

export async function getShippingPaymentSettings() {
  const data = initialShippingPayment();
  const [row, storefrontRow, bankResult, provinces, countries] = await Promise.all([
    prisma.shippingPaymentPolicy.findUnique({ where: { id: 1 } }),
    prisma.storefrontSettings.findUnique({ where: { id: 1 }, select: { settings: true } }),
    fetchVietQrBanks(),
    fetchVietnamProvinces(),
    fetchWorldCountries(),
  ]);
  const storeAddress = extractStoreAddress(storefrontRow?.settings);
  const storeLocations = extractStoreLocations(storefrontRow?.settings, storeAddress);
  const shared = {
    storeAddress,
    storeLocations,
    banks: bankResult.banks,
    banksLoadFailed: bankResult.failed,
    provinces,
    countries,
  };
  if (!row) {
    return {
      ...data,
      ...shared,
      settings: syncShopDeliveryBranches(data.settings, storeLocations),
    };
  }

  const encryptedSecrets = readEncryptedSecrets(row.settings);
  // Tương thích ngược: nếu bản ghi DB cũ lưu `fulfillment.pause` thì chuyển sang `deliveryPause` trước khi parse
  const rawRecord =
    row.settings && typeof row.settings === "object" && !Array.isArray(row.settings)
      ? (row.settings as Record<string, unknown>)
      : null;
  const legacyPause =
    rawRecord &&
    !("deliveryPause" in rawRecord) &&
    rawRecord.fulfillment &&
    typeof rawRecord.fulfillment === "object" &&
    !Array.isArray(rawRecord.fulfillment)
      ? (rawRecord.fulfillment as Record<string, unknown>).pause
      : undefined;
  const normalizedInput =
    rawRecord && legacyPause !== undefined ? { ...rawRecord, deliveryPause: legacyPause } : row.settings;
  const parsed = settingsSchema.safeParse(normalizedInput);
  const resolvedSettings = syncShopDeliveryBranches(
    applyPartnerMasks(parsed.success ? parsed.data : data.settings, encryptedSecrets),
    storeLocations
  );
  return {
    ...data,
    ...shared,
    settings: resolvedSettings,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy,
  };
}

import "server-only";
import { prisma } from "../../../core/server/db.server";
import { fetchVietnamProvinces } from "../../shipping-payment/queries/provincesApi.server";
import { DEFAULT_PRIMARY_LOCATION, defaultSiteSettings } from "../data/siteSettings.defaults";
import { siteSettingsValueSchema } from "../schemas/siteSettings.schemas";
import {
  type LinkedBankSummary,
  type SiteProvinceOption,
  type SiteSettingsPageData,
  type SiteSettingsValue,
} from "../types/siteSettings.types";

function extractBankSummary(raw: unknown): LinkedBankSummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const bank = (raw as Record<string, unknown>).bank;
  if (!bank || typeof bank !== "object" || Array.isArray(bank)) return null;
  const record = bank as Record<string, unknown>;
  const bankName = typeof record.bankName === "string" ? record.bankName : "";
  const accountNumber = typeof record.accountNumber === "string" ? record.accountNumber : "";
  const accountHolder =
    typeof record.accountName === "string"
      ? record.accountName
      : typeof record.accountHolder === "string"
        ? record.accountHolder
        : "";
  if (!bankName && !accountNumber && !accountHolder) return null;
  return { bankName, accountNumber, accountHolder };
}

/** Nếu bản ghi cũ trong DB chưa có mảng `locations`, tự tạo cơ sở chính từ `addressVi` / `workingHoursVi` cũ */
function ensureLocationsHydrated(rawSettings: unknown, parsed: SiteSettingsValue): SiteSettingsValue {
  const rawBrand =
    rawSettings && typeof rawSettings === "object" && !Array.isArray(rawSettings)
      ? (rawSettings as Record<string, unknown>).brand
      : null;
  const hadLocations =
    rawBrand && typeof rawBrand === "object" && !Array.isArray(rawBrand) && Array.isArray((rawBrand as Record<string, unknown>).locations);
  if (hadLocations) return parsed;

  return {
    ...parsed,
    brand: {
      ...parsed.brand,
      locations: [
        {
          ...DEFAULT_PRIMARY_LOCATION,
          streetVi: parsed.brand.addressVi || DEFAULT_PRIMARY_LOCATION.streetVi,
          streetEn: parsed.brand.addressEn || DEFAULT_PRIMARY_LOCATION.streetEn,
          workingHoursVi: parsed.brand.workingHoursVi || DEFAULT_PRIMARY_LOCATION.workingHoursVi,
          workingHoursEn: parsed.brand.workingHoursEn || DEFAULT_PRIMARY_LOCATION.workingHoursEn,
          googleMapsUrl: parsed.brand.googleMapsUrl,
        },
      ],
    },
  };
}

/**
 * Đọc cấu hình chung & giao diện storefront (singleton `id = 1`) kèm danh sách 34 tỉnh/thành
 * và bản tóm tắt tài khoản ngân hàng từ `ShippingPaymentPolicy` để hiển thị tham chiếu.
 */
export async function getSiteSettingsQuery(): Promise<SiteSettingsPageData> {
  const [row, paymentPolicy, rawProvinces] = await Promise.all([
    prisma.storefrontSettings.findUnique({ where: { id: 1 } }),
    prisma.shippingPaymentPolicy.findUnique({ where: { id: 1 }, select: { settings: true } }),
    fetchVietnamProvinces(),
  ]);

  const provinces: SiteProvinceOption[] = rawProvinces.map((item) => ({
    code: item.code,
    apiCode: item.apiCode,
    name: item.name,
    fullName: item.fullName,
  }));
  const bankSummary = extractBankSummary(paymentPolicy?.settings);

  if (!row) {
    return {
      settings: defaultSiteSettings(),
      provinces,
      version: 0,
      updatedAt: null,
      updatedBy: null,
      bankSummary,
    };
  }

  const parsed = siteSettingsValueSchema.safeParse(row.settings);
  return {
    settings: parsed.success ? ensureLocationsHydrated(row.settings, parsed.data) : defaultSiteSettings(),
    provinces,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy,
    bankSummary,
  };
}

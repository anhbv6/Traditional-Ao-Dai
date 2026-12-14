import "server-only";
import { prisma } from "../../../core/server/db.server";
import { defaultSiteSettings } from "../data/siteSettings.defaults";
import { siteSettingsValueSchema } from "../schemas/siteSettings.schemas";
import { type LinkedBankSummary, type SiteSettingsPageData } from "../types/siteSettings.types";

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

/**
 * Đọc cấu hình chung & giao diện storefront (singleton `id = 1`) kèm bản tóm tắt tài khoản ngân hàng
 * từ `ShippingPaymentPolicy` để hiển thị tham chiếu (tránh trùng nguồn sự thật).
 */
export async function getSiteSettingsQuery(): Promise<SiteSettingsPageData> {
  const [row, paymentPolicy] = await Promise.all([
    prisma.storefrontSettings.findUnique({ where: { id: 1 } }),
    prisma.shippingPaymentPolicy.findUnique({ where: { id: 1 }, select: { settings: true } }),
  ]);

  const bankSummary = extractBankSummary(paymentPolicy?.settings);
  if (!row) {
    return {
      settings: defaultSiteSettings(),
      version: 0,
      updatedAt: null,
      updatedBy: null,
      bankSummary,
    };
  }

  const parsed = siteSettingsValueSchema.safeParse(row.settings);
  return {
    settings: parsed.success ? parsed.data : defaultSiteSettings(),
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy,
    bankSummary,
  };
}

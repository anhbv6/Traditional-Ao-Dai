import "server-only";
import { type BankOption } from "../types/shippingPayment.types";

const VIETQR_BANKS_API_URL = "https://api.vietqr.io/v2/banks";
const FETCH_TIMEOUT_MS = 6_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ

interface VietQrBankItem {
  bin?: unknown;
  code?: unknown;
  shortName?: unknown;
  name?: unknown;
  logo?: unknown;
  roundLogo?: unknown;
  roundLogoSvg?: unknown;
  swift_code?: unknown;
  transferSupported?: unknown;
}

interface VietQrBanksResponse {
  code?: unknown;
  data?: unknown;
}

export interface VietQrBanksResult {
  banks: BankOption[];
  failed: boolean;
}

const CACHE_VERSION = 2;
let cachedBanks: { version: number; data: BankOption[]; expiresAt: number } | null = null;

function normalizeVietQrBanks(payload: unknown): BankOption[] {
  if (!payload || typeof payload !== "object") return [];
  const { code, data } = payload as VietQrBanksResponse;
  if (code !== "00" || !Array.isArray(data)) return [];

  const seen = new Set<string>();
  const banks: BankOption[] = [];

  for (const raw of data) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as VietQrBankItem;
    if (item.transferSupported !== 1) continue;
    const bin = typeof item.bin === "string" ? item.bin.trim() : "";
    if (!/^\d{6}$/.test(bin) || seen.has(bin)) continue;
    const shortName = typeof item.shortName === "string" ? item.shortName.trim() : "";
    const fullName = typeof item.name === "string" ? item.name.trim() : shortName;
    const bankCode = typeof item.code === "string" ? item.code.trim() : "";
    if (!shortName) continue;

    const swiftRaw = typeof item.swift_code === "string" ? item.swift_code.trim().toUpperCase() : "";
    const roundLogoSvg = typeof item.roundLogoSvg === "string" ? item.roundLogoSvg.trim() : "";
    const roundLogo = typeof item.roundLogo === "string" ? item.roundLogo.trim() : "";
    const standardLogo = typeof item.logo === "string" ? item.logo.trim() : "";
    const logo = roundLogoSvg || roundLogo || standardLogo || null;
    seen.add(bin);
    banks.push({
      bin,
      code: bankCode || shortName,
      name: shortName,
      fullName: fullName || shortName,
      swiftCode: /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(swiftRaw) ? swiftRaw : null,
      logo,
    });
  }

  return banks;
}

/**
 * Lấy 100% danh sách ngân hàng Việt Nam chuẩn NAPAS từ API công khai VietQR (cache bộ nhớ 24h).
 * Không dùng danh sách dự phòng cứng — nếu API lỗi sẽ báo `failed: true` để giao diện hiển thị nút thử lại.
 */
export async function fetchVietQrBanks(forceRefresh = false): Promise<VietQrBanksResult> {
  if (!forceRefresh && cachedBanks && cachedBanks.version === CACHE_VERSION && cachedBanks.expiresAt > Date.now()) {
    return { banks: cachedBanks.data, failed: false };
  }

  try {
    const response = await fetch(VIETQR_BANKS_API_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      console.warn(`VietQR banks API HTTP ${response.status}`);
      return { banks: [], failed: true };
    }
    const json: unknown = await response.json();
    const banks = normalizeVietQrBanks(json);
    if (banks.length === 0) return { banks: [], failed: true };

    cachedBanks = { version: CACHE_VERSION, data: banks, expiresAt: Date.now() + CACHE_TTL_MS };
    return { banks, failed: false };
  } catch (error) {
    console.warn("Không gọi được VietQR banks API:", error);
    return { banks: [], failed: true };
  }
}

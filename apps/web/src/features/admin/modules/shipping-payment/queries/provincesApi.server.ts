import "server-only";
import { FALLBACK_PROVINCES } from "../data/shippingPayment.defaults";
import { type Province, type WardOption } from "../types/shippingPayment.types";

const PROVINCES_API_BASE = "https://provinces.open-api.vn/api/v2";
const FETCH_TIMEOUT_MS = 6_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ

/** Ánh xạ codename của provinces.open-api.vn v2 sang mã nội bộ & miền để giữ tương thích vùng đã lưu trong DB */
const CODENAME_META: Record<string, { code: string; region: Province["region"] }> = {
  ha_noi: { code: "HN", region: "NORTH" },
  hai_phong: { code: "HP", region: "NORTH" },
  quang_ninh: { code: "QNI", region: "NORTH" },
  bac_ninh: { code: "BN", region: "NORTH" },
  hung_yen: { code: "HY", region: "NORTH" },
  ninh_binh: { code: "NB", region: "NORTH" },
  phu_tho: { code: "PT", region: "NORTH" },
  thai_nguyen: { code: "TN", region: "NORTH" },
  tuyen_quang: { code: "TQ", region: "NORTH" },
  lang_son: { code: "LS", region: "NORTH" },
  cao_bang: { code: "CB", region: "NORTH" },
  lao_cai: { code: "LC", region: "NORTH" },
  son_la: { code: "SL", region: "NORTH" },
  dien_bien: { code: "DB", region: "NORTH" },
  lai_chau: { code: "LCH", region: "NORTH" },
  thanh_hoa: { code: "TH", region: "CENTRAL" },
  nghe_an: { code: "NA", region: "CENTRAL" },
  ha_tinh: { code: "HT", region: "CENTRAL" },
  quang_tri: { code: "QT", region: "CENTRAL" },
  hue: { code: "HUE", region: "CENTRAL" },
  da_nang: { code: "DN", region: "CENTRAL" },
  quang_ngai: { code: "QNG", region: "CENTRAL" },
  gia_lai: { code: "GL", region: "CENTRAL" },
  khanh_hoa: { code: "KH", region: "CENTRAL" },
  dak_lak: { code: "DL", region: "CENTRAL" },
  lam_dong: { code: "LD", region: "CENTRAL" },
  ho_chi_minh: { code: "HCM", region: "SOUTH" },
  dong_nai: { code: "DNA", region: "SOUTH" },
  tay_ninh: { code: "TNI", region: "SOUTH" },
  can_tho: { code: "CT", region: "SOUTH" },
  vinh_long: { code: "VL", region: "SOUTH" },
  dong_thap: { code: "DT", region: "SOUTH" },
  ca_mau: { code: "CM", region: "SOUTH" },
  an_giang: { code: "AG", region: "SOUTH" },
};

interface OpenApiProvinceItem {
  code?: unknown;
  name?: unknown;
  codename?: unknown;
  division_type?: unknown;
  wards?: unknown;
}

interface OpenApiWardItem {
  code?: unknown;
  name?: unknown;
  division_type?: unknown;
}

let cachedProvinces: { data: Province[]; expiresAt: number } | null = null;
const cachedWards = new Map<number, { data: WardOption[]; expiresAt: number }>();

/** Rút gọn tiền tố "Tỉnh " / "Thành phố " cho gọn bảng vùng nhưng giữ "TP. Hồ Chí Minh" dễ đọc */
function formatProvinceDisplayName(rawName: string, codename: string): string {
  const trimmed = rawName.trim();
  if (codename === "ho_chi_minh") return "TP. Hồ Chí Minh";
  return trimmed.replace(/^(Tỉnh|Thành phố)\s+/i, "");
}

function normalizeProvinces(payload: unknown): Province[] {
  if (!Array.isArray(payload)) return [];

  const mapped = new Map<string, Province>();
  for (const raw of payload) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as OpenApiProvinceItem;
    const apiCode = typeof item.code === "number" ? item.code : Number(item.code);
    const codename = typeof item.codename === "string" ? item.codename.trim() : "";
    const rawName = typeof item.name === "string" ? item.name.trim() : "";
    const meta = CODENAME_META[codename];
    if (!meta || !Number.isInteger(apiCode) || apiCode <= 0 || !rawName) continue;

    mapped.set(meta.code, {
      code: meta.code,
      apiCode,
      name: formatProvinceDisplayName(rawName, codename),
      fullName: rawName,
      region: meta.region,
    });
  }

  // Bảo toàn đúng thứ tự 34 tỉnh theo miền và đảm bảo đủ 34 tỉnh (tránh thiếu tỉnh nếu API thay đổi nhẹ)
  if (mapped.size !== FALLBACK_PROVINCES.length) return [];
  return FALLBACK_PROVINCES.map((fallback) => mapped.get(fallback.code) ?? fallback);
}

/**
 * Lấy danh sách 34 tỉnh/thành Việt Nam (địa giới mới 2 cấp từ 07/2025) từ `provinces.open-api.vn/api/v2/p/`.
 * Cache bộ nhớ 24h và tự fallback về danh sách 34 tỉnh nội bộ khi mạng lỗi.
 */
export async function fetchVietnamProvinces(): Promise<Province[]> {
  if (cachedProvinces && cachedProvinces.expiresAt > Date.now()) return cachedProvinces.data;

  try {
    const response = await fetch(`${PROVINCES_API_BASE}/p/`, {
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      console.warn(`Provinces API v2 HTTP ${response.status}, sử dụng danh sách 34 tỉnh dự phòng`);
      return FALLBACK_PROVINCES;
    }
    const json: unknown = await response.json();
    const provinces = normalizeProvinces(json);
    if (provinces.length === 0) return FALLBACK_PROVINCES;

    cachedProvinces = { data: provinces, expiresAt: Date.now() + CACHE_TTL_MS };
    return provinces;
  } catch (error) {
    console.warn("Không gọi được provinces.open-api.vn/api/v2/p/, sử dụng danh sách dự phòng:", error);
    return FALLBACK_PROVINCES;
  }
}

/**
 * Lấy danh sách Phường/Xã/Đặc khu trực thuộc một tỉnh theo `apiCode` (mã chuẩn Tổng cục Thống kê)
 * từ `provinces.open-api.vn/api/v2/p/{code}?depth=2` (mô hình 2 cấp, không có quận/huyện).
 */
export async function fetchProvinceWards(apiCode: number): Promise<WardOption[]> {
  const cached = cachedWards.get(apiCode);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const response = await fetch(`${PROVINCES_API_BASE}/p/${apiCode}?depth=2`, {
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`PROVINCE_WARDS_HTTP_${response.status}`);

  const json = (await response.json()) as OpenApiProvinceItem;
  const rawWards = Array.isArray(json?.wards) ? json.wards : [];
  const wards: WardOption[] = [];

  for (const raw of rawWards) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as OpenApiWardItem;
    const code = typeof item.code === "number" ? item.code : Number(item.code);
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const divisionType = typeof item.division_type === "string" ? item.division_type.trim() : "";
    if (!Number.isInteger(code) || code <= 0 || !name) continue;
    wards.push({ code, name, divisionType });
  }

  cachedWards.set(apiCode, { data: wards, expiresAt: Date.now() + CACHE_TTL_MS });
  return wards;
}

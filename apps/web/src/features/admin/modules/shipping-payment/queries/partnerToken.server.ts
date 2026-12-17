import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import {
  SHIPPING_PARTNER_CODES,
  type PartnerTokenUpdates,
  type ShippingPartnerCode,
  type ShippingPaymentSettings,
} from "../types/shippingPayment.types";

const CIPHER_PREFIX = "enc:v1:";
let warnedFallbackSecret = false;

/** Dẫn xuất khóa AES-256 chỉ tồn tại ở server (không gửi xuống client) */
function deriveSecretKey(): Buffer {
  const configured = process.env.SHIPPING_TOKEN_SECRET?.trim();
  if (!configured && process.env.NODE_ENV === "production" && !warnedFallbackSecret) {
    warnedFallbackSecret = true;
    console.warn(
      "[shipping-payment] Thiếu biến môi trường SHIPPING_TOKEN_SECRET — đang tạm dẫn xuất khóa từ DATABASE_URL. Nên cấu hình SHIPPING_TOKEN_SECRET cố định để tránh mất giải mã token khi đổi chuỗi kết nối DB."
    );
  }
  const seed = configured || process.env.DATABASE_URL || "thiencanh-local-dev-key";
  return createHash("sha256").update(`thiencanh:shipping-partner:${seed}`).digest();
}

/** Che chuỗi token trước khi trả ra trình duyệt (chỉ giữ 4 ký tự cuối) */
export function maskPartnerToken(token: string): string {
  const trimmed = token.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 4) return "••••";
  return `••••${trimmed.slice(-4)}`;
}

/** Mã hóa token bằng AES-256-GCM trước khi lưu JSON vào PostgreSQL */
export function encryptPartnerToken(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveSecretKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${CIPHER_PREFIX}${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

/** Giải mã token đã lưu trong DB */
export function decryptPartnerToken(stored: string): string | null {
  if (!stored) return null;
  if (!stored.startsWith(CIPHER_PREFIX)) return stored;
  const parts = stored.slice(CIPHER_PREFIX.length).split(".");
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0]!, "base64");
    const tag = Buffer.from(parts[1]!, "base64");
    const ciphertext = Buffer.from(parts[2]!, "base64");
    const decipher = createDecipheriv("aes-256-gcm", deriveSecretKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Đọc bản đồ token đã mã hóa từ trường nội bộ `_partnerSecrets` trong cột JSON settings */
export function readEncryptedSecrets(rawSettings: unknown): Partial<Record<ShippingPartnerCode, string>> {
  if (!rawSettings || typeof rawSettings !== "object" || Array.isArray(rawSettings)) return {};
  const rawSecrets = (rawSettings as Record<string, unknown>)._partnerSecrets;
  if (!rawSecrets || typeof rawSecrets !== "object" || Array.isArray(rawSecrets)) return {};
  const result: Partial<Record<ShippingPartnerCode, string>> = {};
  for (const code of SHIPPING_PARTNER_CODES) {
    const value = (rawSecrets as Record<string, unknown>)[code];
    if (typeof value === "string" && value.length > 0) result[code] = value;
  }
  return result;
}

/** Gộp thay đổi token từ client vào bản đồ token đang lưu ở server */
export function mergeEncryptedSecrets(
  existing: Partial<Record<ShippingPartnerCode, string>>,
  updates?: PartnerTokenUpdates
): Partial<Record<ShippingPartnerCode, string>> {
  const next: Partial<Record<ShippingPartnerCode, string>> = { ...existing };
  if (!updates) return next;
  for (const code of SHIPPING_PARTNER_CODES) {
    if (!(code in updates)) continue;
    const value = updates[code];
    if (value === null || value === "") {
      delete next[code];
    } else if (typeof value === "string" && value.trim()) {
      next[code] = encryptPartnerToken(value.trim());
    }
  }
  return next;
}

/** Gắn trạng thái `hasToken` & `tokenMasked` từ secrets ở server — tuyệt đối không trả token thật về client */
export function applyPartnerMasks(
  settings: ShippingPaymentSettings,
  encryptedSecrets: Partial<Record<ShippingPartnerCode, string>>
): ShippingPaymentSettings {
  return {
    ...settings,
    partners: settings.partners.map((partner) => {
      const encrypted = encryptedSecrets[partner.code];
      const plain = encrypted ? decryptPartnerToken(encrypted) : null;
      return {
        ...partner,
        hasToken: Boolean(plain),
        tokenMasked: plain ? maskPartnerToken(plain) : "",
      };
    }),
  };
}

export interface PartnerTestResult {
  ok: boolean;
  shopName?: string;
  shopId?: string;
}

/**
 * Kiểm tra kết nối trực tiếp tới cổng API đối tác (timeout 8 giây).
 * Chỉ gọi endpoint đọc danh sách cửa hàng / kho của tài khoản để xác thực token sống.
 */
export async function testPartnerConnection({
  code,
  token,
  shopId,
  sandbox,
}: {
  code: ShippingPartnerCode;
  token: string;
  shopId?: string;
  sandbox: boolean;
}): Promise<PartnerTestResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    if (code === "GHN") {
      const baseUrl = sandbox ? "https://dev-online-gateway.ghn.vn" : "https://online-gateway.ghn.vn";
      const res = await fetch(`${baseUrl}/shiip/public-api/v2/shop/all`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Token: token },
        body: JSON.stringify({ offset: 0, limit: 50, client_phone: "" }),
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false };
      const json = (await res.json()) as {
        code?: number;
        data?: { shops?: Array<{ _id?: number; name?: string }> };
      };
      if (json.code !== 200) return { ok: false };
      const shops = json.data?.shops ?? [];
      const matched = shopId ? shops.find((item) => String(item._id) === shopId.trim()) : shops[0];
      if (shopId && shops.length > 0 && !matched) return { ok: false };
      return {
        ok: true,
        shopName: matched?.name,
        shopId: matched?._id ? String(matched._id) : shopId,
      };
    }

    if (code === "GHTK") {
      const baseUrl = sandbox ? "https://services-staging.ghtklab.com" : "https://services.giaohangtietkiem.vn";
      const res = await fetch(`${baseUrl}/services/shipment/list_pick_add`, {
        method: "GET",
        headers: { Token: token },
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false };
      const json = (await res.json()) as { success?: boolean; data?: Array<{ pick_name?: string }> };
      if (!json.success) return { ok: false };
      return { ok: true, shopName: json.data?.[0]?.pick_name };
    }

    const res = await fetch("https://partner.viettelpost.vn/v2/user/listInventory", {
      method: "GET",
      headers: { Token: token },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as {
      status?: number;
      data?: Array<{ groupaddressId?: number; name?: string }>;
    };
    if (json.status !== 200) return { ok: false };
    const warehouses = json.data ?? [];
    const matched = shopId ? warehouses.find((item) => String(item.groupaddressId) === shopId.trim()) : warehouses[0];
    return {
      ok: true,
      shopName: matched?.name,
      shopId: matched?.groupaddressId ? String(matched.groupaddressId) : shopId,
    };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timeout);
  }
}

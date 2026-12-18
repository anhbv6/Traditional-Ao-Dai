/**
 * Loại biến động của một cây vải:
 * - CUT: cắt may cho đơn (trừ mét, có thể gắn mã đơn)
 * - RESTOCK: nhập thêm vào cây (cộng mét)
 * - WASTE: hao hụt — lỗi dệt, cắt hỏng, ố (trừ mét)
 * - ADJUST: kiểm kê — đo lại và đặt số mét thực tế
 */
export const FABRIC_MOVEMENT_TYPES = ["CUT", "RESTOCK", "WASTE", "ADJUST"] as const;
export type FabricMovementType = (typeof FABRIC_MOVEMENT_TYPES)[number];

/** Tình trạng cây vải — tính từ số mét còn lại so với ngưỡng, không lưu */
export type FabricStockStatus = "OK" | "LOW" | "OUT" | "INACTIVE";

export interface FabricMaterialOption {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  isActive: boolean;
  widthCm: number | null;
  /** Định mức mét cho một thân áo — null = chất liệu chưa có định mức */
  metersPerTop: number | null;
  metersPerPants: number | null;
  colorIds?: string[];
  colorImages?: { colorId: string; image: string; images?: string[] }[];
  closeupImages?: string[];
}

export interface FabricColorOption {
  id: string;
  name: string;
  nameEn: string | null;
  hex: string;
}

export interface FabricProductOption {
  id: string;
  code: string;
  name: string;
  /** Chất liệu chính của mẫu áo */
  materialId: string | null;
  /** Danh sách ID màu từ các biến thể SKU */
  colorIds?: string[];
  /** Mẫu áo đang hiện trên web */
  isVisible: boolean;
  /** Ảnh đại diện sản phẩm */
  image?: string | null;
  /** Giá bán cơ bản */
  basePrice?: number;
}

export interface FabricMovement {
  id: string;
  type: FabricMovementType;
  /** Số mét thay đổi (âm khi trừ) */
  delta: number;
  balanceAfter: number;
  orderCode: string | null;
  note: string | null;
  actorName: string;
  createdAt: string;
}

export interface AdminFabricRoll {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  materialId: string;
  colorId: string | null;
  /** Số mét lúc nhập cây — mốc để vẽ thanh còn lại */
  receivedMeters: number;
  remainingMeters: number;
  lowStockThreshold: number;
  isActive: boolean;
  productId: string | null;
  /** Khổ vải riêng của cây (cm) — null = theo chất liệu */
  widthCm?: number | null;
  /** Định mức mét thân áo riêng của cây — null = theo chất liệu */
  metersPerTop?: number | null;
  /** Ảnh thực tế của cây vải — null = kế thừa từ chất liệu */
  image?: string | null;
  receivedAt: string;
  updatedAt: string;
  /** Biến động gần nhất, mới nhất trước */
  movements: FabricMovement[];
}

export interface AdminFabricStockData {
  rolls: AdminFabricRoll[];
  materials: FabricMaterialOption[];
  colors: FabricColorOption[];
  products: FabricProductOption[];
  /** Mốc "bây giờ" của server — để thời gian tương đối giống nhau ở server và client */
  now: string;
}

export interface AdminFabricRollDetailData {
  roll: AdminFabricRoll;
  materials: FabricMaterialOption[];
  colors: FabricColorOption[];
  products: FabricProductOption[];
  now: string;
}

/** Dữ liệu nhập / sửa cây vải từ dialog */
export interface FabricRollInput {
  materialId: string;
  colorId?: string | null;
  name: string;
  nameEn?: string | null;
  code: string;
  receivedMeters: number;
  lowStockThreshold: number;
  productId: string | null;
  widthCm?: number | null;
  metersPerTop?: number | null;
  image?: string | null;
}

/** Dữ liệu ghi một biến động từ dialog */
export interface FabricMovementInput {
  type: FabricMovementType;
  /** CUT / RESTOCK / WASTE: số mét thay đổi (dương); ADJUST: số mét đo thực tế */
  meters: number;
  orderCode: string | null;
  note: string | null;
}

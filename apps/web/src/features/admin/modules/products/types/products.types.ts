import { type MeasurementKey, type ProductGroup } from "@repo/shared/sizing";
import { type AdminAttributeGroup } from "@/features/admin/modules/attributes";
import { type SaleMode } from "../utils/saleModes";

export interface AdminProductItem {
  id: string;
  code: string;
  name: string;
  nameEn?: string | null;
  slug: string;
  saleMode: SaleMode;
  materialName: string | null;
  materialNameEn?: string | null;
  basePrice: number;
  images: string[];
  soldCount: number;
  isCustomFit: boolean;
  isActive: boolean;
  isFeatured: boolean;
  categoryId: string;
  categoryName: string | null;
  categoryNameEn?: string | null;
  categoryGroup: ProductGroup;
  variantsCount: number;
  totalStock: number;
  /** Số SKU đang ở mức sắp hết (LOW_STOCK_THRESHOLD) */
  lowStockVariants: number;
  createdAt: Date | string;
}

export interface AdminProductVariant {
  id: string;
  sku: string;
  size: string;
  /** Thuộc tính màu đã gắn; null = SKU cũ chỉ có tên màu dạng chữ hoặc không màu */
  colorId: string | null;
  color: string | null;
  /** null = dùng giá bán chung của sản phẩm */
  price: number | null;
  stock: number;
  /** Đã có đơn hàng / giỏ hàng → không xóa được */
  inUse: boolean;
}

export interface ProductSetItem {
  label: string;
  labelEn: string;
  quantity: number;
  /** Chất liệu riêng của món này; null = theo chất liệu chính */
  materialId: string | null;
  /** Màu cụ thể của chất liệu dùng cho món này; null = theo màu vải chính (nếu kế thừa) hoặc không cố định */
  materialColorId: string | null;
}

export interface ProductColorImage {
  colorId: string;
  images: string[];
}

export interface AdminProductSaleEventRef {
  id: string;
  name: string;
  nameEn: string | null;
  badge: string;
  badgeEn: string | null;
  state: "RUNNING" | "SCHEDULED" | "PAUSED";
  salePrice: number;
  discountPercent: number;
  startAt: string;
  endAt: string;
  /** true nếu là mức giá thấp nhất đang áp dụng thực tế cho sản phẩm */
  isWinning: boolean;
}

export interface AdminProductDetail {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  slug: string;
  description: string | null;
  descriptionEn: string | null;
  categoryId: string;
  saleMode: SaleMode;
  setItems: ProductSetItem[];
  leadTimeDays: number | null;
  /** Danh sách số đo khách cần gửi khi đặt may đo (rỗng = theo bộ mặc định của nhóm hàng) */
  customMeasurementKeys: MeasurementKey[];
  materialId: string | null;
  /** Màu cụ thể của chất liệu chính (thuộc Material.colorIds); null = không cố định 1 màu */
  materialColorId: string | null;
  /** Bảng size gắn riêng; null = theo loại sản phẩm */
  sizeChartId: string | null;
  basePrice: number;
  images: string[];
  primaryColorId: string | null;
  colorImages: ProductColorImage[];
  isActive: boolean;
  isCustomFit: boolean;
  isFeatured: boolean;
  soldCount: number;
  /** id các giá trị đặc tính thiết kế (cổ, tay, họa tiết, tà, dịp) */
  attributeIds: string[];
  variants: AdminProductVariant[];
  /** Các chương trình sale đang chạy / sắp diễn ra / tạm dừng có áp dụng cho sản phẩm này */
  saleEvents: AdminProductSaleEventRef[];
  updatedAt: string;
}

export interface AdminProductCategory {
  id: string;
  name: string;
  /** "Nhóm gốc › Loại con" để phân biệt các loại trùng tên ở nhóm khác */
  label: string;
  group: ProductGroup;
  parentId: string | null;
  /** Bảng size mặc định đã tính thừa hưởng (loại con chưa gắn thì lấy của nhóm gốc) */
  defaultSizeChartId: string | null;
}

export interface AdminProductSizeChart {
  id: string;
  name: string;
  group: ProductGroup;
  isActive: boolean;
  sizeLabels: string[];
}

/** Một màu vải trong hồ sơ chất liệu (kèm ảnh mẫu vải của đúng màu đó nếu có) */
export interface AdminProductMaterialColorOption {
  colorId: string;
  name: string;
  nameEn: string | null;
  hex: string | null;
  image: string | null;
}

/** Chất liệu để chọn trong form — kèm bảng màu, ảnh mẫu và thông số kế thừa (thanh đo, bảo quản, định mức) */
export interface AdminProductMaterialOption {
  id: string;
  code: string;
  name: string;
  cover: string | null;
  colors: AdminProductMaterialColorOption[];
  composition: { fiber: string; percent: number }[];
  metrics: Record<"stretch" | "thickness" | "drape" | "sheerness" | "sheen", number | null>;
  careCodes: string[];
  metersPerTop: number | null;
  metersPerPants: number | null;
  isActive: boolean;
  rollCount: number;
  remainingMeters: number;
  topsAvailable: number | null;
}

/** Giá trị thuộc tính dùng trong form sản phẩm (màu, size, đặc tính thiết kế) */
export interface AdminProductAttributeOption {
  id: string;
  /** Mã nhóm thuộc tính: COLOR, SIZE hoặc nhóm đặc tính thiết kế (có sẵn hoặc admin thêm) */
  group: string;
  code: string;
  name: string;
  hex: string | null;
  isActive: boolean;
}

/** Nhóm đặc tính thiết kế (không gồm màu / size) theo thứ tự ở màn Thuộc tính */
export interface AdminProductDesignGroup {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  description?: string | null;
  descriptionEn?: string | null;
  isActive: boolean;
  applicableGroups: ProductGroup[];
  allowMultiple: boolean;
}

/** Dữ liệu tham chiếu cho màn chi tiết sản phẩm */
export interface AdminProductEditorOptions {
  categories: AdminProductCategory[];
  sizeCharts: AdminProductSizeChart[];
  materials: AdminProductMaterialOption[];
  attributes: AdminProductAttributeOption[];
  designGroups: AdminProductDesignGroup[];
  /** Nhóm thuộc tính Màu sắc (COLOR) để tái sử dụng dialog tạo màu chuẩn của module Thuộc tính */
  colorGroup: AdminAttributeGroup | null;
}

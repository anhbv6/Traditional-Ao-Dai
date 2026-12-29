import { type Locale } from "@repo/shared";
import { type CatalogVariant } from "@repo/shared/catalog";

/**
 * Kiểu dữ liệu hiển thị của feature sản phẩm.
 * Dữ liệu mock nằm trong `../data/*` — import trực tiếp từ đó, không re-export qua file type.
 */

export type { MockProduct } from "../data/mockProducts";
export type { Locale };

/**
 * Bộ lọc ban đầu đọc từ URL trang Cửa hàng (chuỗi thô, `useProducts` tự kiểm tra hợp lệ):
 * `?category=wedding&type=custom&color=red&material=silk&maxPrice=2000000`.
 * Màn khác muốn mở sẵn bộ lọc nào thì gắn tham số tương ứng — nhóm lọc đó sẽ tự mở.
 */
/** Ô màu trên thẻ sản phẩm (bấm để đổi ảnh theo màu) */
export type ProductColorSwatch = {
  name: string;
  hex: string;
  imageSrc?: string;
};

export interface ProductFilterParams {
  /** Slug danh mục (cha hoặc con) */
  category?: string;
  /** Slug bộ sưu tập */
  collection?: string;
  /** Hình thức mua — `ready` | `custom` */
  type?: string;
  /** Màu — mã màu, họ màu hoặc tên màu */
  color?: string;
  /** Chất liệu — mã hoặc tên chất liệu */
  material?: string;
  /** Kích thước */
  size?: string;
  /** Mã đặc tính thiết kế */
  attribute?: string;
  /** Giá tối đa (VND) */
  maxPrice?: string;
  /** Chỉ xem sản phẩm đang giảm giá */
  sale?: boolean;
  /** Kiểu sắp xếp ban đầu */
  sort?: string;
  /** Trang ban đầu */
  page?: number;
}

export interface DisplayColor {
  name: string;
  hex: string;
  imageSrc?: string;
}

/** Giá theo size (số nguyên VND) — size may đo có thể đắt hơn và không áp dụng giảm giá */
export type SizePrices = Record<string, { price: number; originalPrice?: number }>;

export interface DisplayProduct {
  id: string;
  /** Slug trên URL `/products/<slug>` — khóa sản phẩm trong giỏ hàng & yêu thích */
  slug: string;
  name: string;
  description: string;
  price: string;
  /** Giá số nguyên VND (giỏ hàng / yêu thích) */
  priceValue: number;
  originalPrice?: string;
  originalPriceValue?: number;
  /** Giá riêng theo từng size (nếu sản phẩm có biến thể giá) */
  sizePrices?: SizePrices;
  variants?: CatalogVariant[];
  /** Danh sách toàn bộ ảnh gallery của sản phẩm */
  galleryImages?: string[];
  imageSrc: string;
  hoverImageSrc: string;
  imageAlt: string;
  category: string;
  purchaseType: string;
  /** Quy cách bán: một món, theo bộ, hoặc may đo riêng */
  saleMode?: "SINGLE" | "SET" | "CUSTOM";
  /** Các món trong bộ (chỉ có khi sản phẩm bán theo bộ `SET`) */
  setItems?: Array<{ label: string; quantity: number }>;
  material: string;
  /** Mã chất liệu (VD `VAI-LUA-TO-TAM`) để mở trực tiếp hồ sơ vải ở Thư mục vải */
  materialCode?: string | null;
  sizes: string[];
  colors: DisplayColor[];
  /** Các đặc tính thiết kế (kiểu tay áo, kỹ thuật họa tiết, chiều dài tà, dịp sử dụng…) */
  attributes?: Array<{ id: string; label: string; value: string }>;
  longDescription: string;
  secondaryDescription: string;
  rating: string;
  reviewCount: string;
  stock: string;
  sku: string;
  related: string;
}

export interface RelatedProductItem {
  id: string;
  /** Danh sách toàn bộ ảnh gallery của sản phẩm */
  galleryImages?: string[];
  imageSrc: string;
  hoverImageSrc: string;
  imageAlt: string;
  name: string;
  description: string;
  price: string;
  /** Giá số nguyên VND (giỏ hàng / yêu thích) */
  priceValue: number;
  originalPrice?: string;
  colors: DisplayColor[];
  sizes: string[];
  material: string;
  /** Mã chất liệu (VD `VAI-LUA-TO-TAM`) để mở trực tiếp hồ sơ vải ở Thư mục vải */
  materialCode?: string | null;
  purchaseType: string;
}

export type GridSize = 3 | 4 | 5;
export type SortKey = "newest" | "priceAsc" | "priceDesc" | "bestSeller" | "rating";

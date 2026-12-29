import { type ProductColorSwatch } from "@/features/products";

/**
 * Một sản phẩm trong danh sách yêu thích — bản chụp lưu tạm ở localStorage khi bấm tim.
 * Tiền tệ: số nguyên VND (định dạng bằng `formatVnd` từ @repo/shared khi hiển thị).
 * Trên trang Yêu thích, dữ liệu được làm mới từ catalog công khai theo `slug` để luôn đúng giá, khuyến mãi và biến thể.
 */
export interface WishlistItem {
  /** Slug sản phẩm — khóa nhận diện (trùng với khóa trong giỏ hàng) */
  slug: string;
  name: string;
  image: string;
  /** Giá VND (số nguyên) */
  price: number;
  /** Giá gốc VND trước khuyến mãi (nếu có) */
  originalPrice?: number;
  /** Dòng phụ: chất liệu hoặc mô tả ngắn */
  subline?: string;
  /** `custom` — đặt may theo số đo, phải chọn số đo ở trang chi tiết (không thêm thẳng vào giỏ) */
  purchaseType: "ready" | "custom";
  /** Thời điểm thêm (epoch ms) — dùng để sắp xếp "Mới thêm" */
  addedAt: number;
}

export type NewWishlistItem = Omit<WishlistItem, "addedAt">;

export type WishlistSortKey = "recent" | "priceAsc" | "priceDesc";

export type WishlistFilterKey = "all" | "ready" | "custom" | "sale";

/** Mục yêu thích sau khi đối chiếu với dữ liệu sản phẩm thật từ API catalog */
export interface ResolvedWishlistItem extends WishlistItem {
  hoverImage?: string;
  colorSwatches: ProductColorSwatch[];
  sizes: string[];
  /** `true` khi sản phẩm còn mở bán & khả dụng trên cửa hàng */
  available: boolean;
  /** `true` khi sản phẩm không còn trong catalog công khai (đã ẩn / ngừng kinh doanh) */
  isUnavailable: boolean;
  /** `true` khi nên đưa sang trang chi tiết chọn màu / size thay vì tự thêm size mặc định */
  chooseVariant: boolean;
}

import { type ProductGroup } from "@repo/shared/sizing";
import { type ColorFamily } from "../utils/attributeMeta";

/** Nhóm thuộc tính (thuộc tính cha) — chỉ COLOR/SIZE cố định hệ thống, mọi nhóm đặc tính thiết kế đều linh hoạt */
export interface AdminAttributeGroup {
  id: string;
  /** Mã ổn định: COLOR, SIZE, NECKLINE... hoặc mã tự sinh AG-0001 */
  code: string;
  name: string;
  nameEn: string | null;
  description: string | null;
  descriptionEn: string | null;
  /** Tên icon Lucide tùy chọn (null = dùng icon mặc định theo mã) */
  icon: string | null;
  isSystem: boolean;
  /** Ẩn/hiện nhóm đặc tính trên form sản phẩm & cửa hàng mà không cần xóa */
  isActive: boolean;
  /** Phạm vi nhóm hàng áp dụng (rỗng = áp dụng mọi nhóm hàng) */
  applicableGroups: ProductGroup[];
  /** Có hiển thị trong bộ lọc cửa hàng hay không */
  showInFilter: boolean;
  /** Cho phép chọn nhiều giá trị trên 1 sản phẩm (false = chỉ chọn 1 giá trị) */
  allowMultiple: boolean;
  position: number;
  valueCount: number;
}

export interface AdminAttributeValue {
  id: string;
  groupId: string;
  /** Mã nhóm (COLOR, SIZE, NECKLINE...) — màu / size có hành vi riêng */
  group: string;
  code: string;
  name: string;
  nameEn: string | null;
  description: string | null;
  descriptionEn: string | null;
  hex: string | null;
  family: ColorFamily | null;
  /** Ảnh tượng trưng tùy chọn (chỉ dùng cho đặc tính thiết kế) */
  imageUrl: string | null;
  isActive: boolean;
  position: number;
  /** Số SKU đang dùng (chỉ màu và size — khớp theo tên màu / ký hiệu size của biến thể); null với nhóm khác */
  skuCount: number | null;
  /** Số sản phẩm đang gắn đặc tính thiết kế này (null với màu và size) */
  productCount: number | null;
}

/** Dữ liệu màn thuộc tính: nhóm (theo thứ tự) + mọi giá trị */
export interface AdminAttributeData {
  groups: AdminAttributeGroup[];
  values: AdminAttributeValue[];
}

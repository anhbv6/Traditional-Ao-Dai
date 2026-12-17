/**
 * Ma trận phân quyền khu vực quản trị — NGUỒN DUY NHẤT cho menu, page (requireAdminPage),
 * Server Action (authorizeAdminAction) và ẩn/hiện nút trên UI. File thuần, dùng được cả server lẫn client.
 *
 * Nguyên tắc:
 * - ADMIN (Super Admin) có toàn quyền.
 * - STAFF chỉ vào được module khi được cấp quyền tương ứng trong `User.permissions` (mặc định rỗng = quyền tối thiểu).
 * - Module `role: "ADMIN"` chỉ dành cho Super Admin (nhân sự, voucher).
 */
import { PERMISSIONS, type Permission } from "@repo/shared";

export type { Permission } from "@repo/shared";

/** Thứ tự hiển thị các quyền chi tiết (bảng phân quyền, form tạo nhân viên) */
export const STAFF_PERMISSIONS: readonly Permission[] = PERMISSIONS;

export interface AdminAccessRule {
  /** Chỉ Super Admin */
  role?: "ADMIN";
  /** Quyền chi tiết STAFF cần có (ADMIN luôn qua) */
  permission?: Permission;
  /** STAFF chỉ cần có MỘT trong các quyền này */
  anyOf?: readonly Permission[];
  /** Chỉ dành cho STAFF — ADMIN đã có màn tổng nên không cần (VD "Yêu cầu của tôi") */
  staffOnly?: boolean;
}

/** Người dùng tối thiểu cần để kiểm tra quyền */
export interface AdminAccessSubject {
  role: string;
  permissions: readonly Permission[];
}

export type AdminModule =
  | "dashboard"
  // Danh mục
  | "collections"
  | "categories"
  | "materials"
  | "attributes"
  | "sizeCharts"
  | "products"
  // Kho
  | "fabrics"
  | "inventory"
  | "inventoryHistory"
  // Đơn hàng
  | "tailoring"
  | "orders"
  | "returns"
  | "supportChat"
  // Bình luận & đánh giá
  | "articleComments"
  | "productReviews"
  | "storeReviews"
  // Người dùng
  | "customers"
  | "staff"
  // Khuyến mãi
  | "vouchers"
  | "saleEvents"
  // Phê duyệt
  | "approvals"
  | "approvalHistory"
  | "approvalMine"
  // Cấu hình
  | "siteSettings"
  | "shippingPayment"
  | "rolePermissions"
  | "cms";

/**
 * Quyền truy cập (xem trang) theo module
 */
export const ADMIN_MODULE_ACCESS: Record<AdminModule, AdminAccessRule> = {
  dashboard: {},
  collections: { permission: "MANAGE_INVENTORY" },
  categories: { permission: "MANAGE_INVENTORY" },
  materials: { permission: "MANAGE_INVENTORY" },
  attributes: { permission: "MANAGE_INVENTORY" },
  sizeCharts: { permission: "MANAGE_INVENTORY" },
  products: { permission: "MANAGE_INVENTORY" },
  fabrics: { permission: "MANAGE_INVENTORY" },
  inventory: { permission: "MANAGE_INVENTORY" },
  inventoryHistory: { permission: "MANAGE_INVENTORY" },
  tailoring: { permission: "UPDATE_TAILORING" },
  orders: { permission: "MANAGE_ORDERS" },
  returns: { permission: "MANAGE_ORDERS" },
  supportChat: { permission: "MANAGE_ORDERS" },
  articleComments: { permission: "MANAGE_CONTENT" },
  productReviews: { anyOf: ["MANAGE_ORDERS", "MANAGE_CONTENT"] },
  storeReviews: { anyOf: ["MANAGE_ORDERS", "MANAGE_CONTENT"] },
  // Nhân viên xử lý đơn cần tra cứu khách hàng & số đo; khóa/mở tài khoản chỉ ADMIN (xem ADMIN_ACTION_ACCESS)
  customers: { permission: "MANAGE_ORDERS" },
  staff: { role: "ADMIN" },
  vouchers: { role: "ADMIN" },
  saleEvents: { role: "ADMIN" },
  // Hàng đợi và lịch sử duyệt chỉ ADMIN; nhân viên theo dõi yêu cầu của mình ở approvalMine
  approvals: { role: "ADMIN" },
  approvalHistory: { role: "ADMIN" },
  approvalMine: { staffOnly: true },
  siteSettings: { role: "ADMIN" },
  shippingPayment: { role: "ADMIN" },
  rolePermissions: { role: "ADMIN" },
  cms: { permission: "MANAGE_CONTENT" },
};

/**
 * Quyền cho các thao tác nhạy cảm bên trong module
 */
export const ADMIN_ACTION_ACCESS = {
  reviewApproval: { role: "ADMIN" },
  toggleCustomerActive: { role: "ADMIN" },
  viewReports: { permission: "VIEW_REPORTS" },
  /** Danh sách đơn trên dashboard: phục vụ cả xử lý đơn lẫn theo dõi may đo */
  viewDashboardOrders: { anyOf: ["MANAGE_ORDERS", "UPDATE_TAILORING"] },
  manageOrders: { permission: "MANAGE_ORDERS" },
  updateTailoring: { permission: "UPDATE_TAILORING" },
  manageInventory: { permission: "MANAGE_INVENTORY" },
} as const satisfies Record<string, AdminAccessRule>;

/**
 * Kiểm tra người dùng có thỏa quy tắc truy cập hay không
 */
export function canAccess(user: AdminAccessSubject | null | undefined, rule: AdminAccessRule = {}): boolean {
  if (!user || (user.role !== "ADMIN" && user.role !== "STAFF")) return false;
  if (user.role === "ADMIN") return !rule.staffOnly;
  if (rule.role === "ADMIN") return false;
  if (rule.permission && !user.permissions.includes(rule.permission)) return false;
  if (rule.anyOf && !rule.anyOf.some((permission) => user.permissions.includes(permission))) return false;
  return true;
}

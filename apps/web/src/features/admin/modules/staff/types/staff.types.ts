import { type UserStatus } from "@repo/db";
import { type Permission } from "../../../core/session/permissions";

export interface StaffMemberItem {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  /** Rỗng = chưa được cấp quyền chi tiết nào */
  permissions: Permission[];
  permissionsUpdatedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface CreateStaffInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
  permissions: Permission[];
}

/** Một dòng màn Nhân sự (ngày giờ dạng ISO để truyền qua Server Component) */
export interface StaffRow {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  status: "ACTIVE" | "LOCKED";
  permissions: Permission[];
  permissionsUpdatedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  /** Số thao tác ghi nhật ký (AuditLog + cập nhật xưởng) trong 30 ngày */
  activity30d: number;
  lastActivityAt: string | null;
}

export interface StaffBoardData {
  staff: StaffRow[];
  /** Super Admin đang xem — không tự khóa chính mình */
  currentUserId: string;
  now: string;
}

/** Một dòng hoạt động gần đây của nhân viên */
export interface StaffActivity {
  id: string;
  /** "AUDIT" = thao tác quản trị (mã action), "TAILORING" = cập nhật công đoạn xưởng */
  source: "AUDIT" | "TAILORING";
  action: string;
  /** Mã đơn / mã đối tượng để dễ nhận ra */
  reference: string | null;
  createdAt: string;
}

export interface StaffDetailData extends StaffRow {
  activeSessions: number;
  activities: StaffActivity[];
  templates: RoleTemplateItem[];
  now: string;
}

/** Một lần đổi quyền (AuditLog STAFF_PERMISSIONS_UPDATED / STAFF_CREATED) cho màn Phân quyền */
export interface PermissionChangeLog {
  id: string;
  kind: "UPDATED" | "CREATED" | "TEMPLATE_CREATED" | "TEMPLATE_UPDATED" | "TEMPLATE_DELETED";
  actorName: string | null;
  targetId: string | null;
  targetName: string | null;
  added: Permission[];
  removed: Permission[];
  createdAt: string;
}

export interface RoleTemplateItem {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  description: string | null;
  descriptionEn: string | null;
  permissions: Permission[];
  order: number;
  isSystem: boolean;
  updatedAt: string;
}

export interface RolePermissionsData extends StaffBoardData {
  templates: RoleTemplateItem[];
  history: PermissionChangeLog[];
}

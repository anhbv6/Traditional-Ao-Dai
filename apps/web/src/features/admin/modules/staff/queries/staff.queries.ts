import { prisma } from "../../../core/server/db.server";
import { STAFF_PERMISSIONS, type Permission } from "../../../core/session/permissions";
import {
  type PermissionChangeLog,
  type RolePermissionsData,
  type RoleTemplateItem,
  type StaffActivity,
  type StaffBoardData,
  type StaffDetailData,
  type StaffMemberItem,
  type StaffRow,
} from "../types/staff.types";

/** Các trường của một dòng nhân viên (dùng chung cho danh sách và kết quả tạo mới) */
export const STAFF_MEMBER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatarUrl: true,
  status: true,
  permissions: true,
  permissionsUpdatedAt: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

/**
 * Lấy danh sách nhân viên kèm quyền chi tiết (không gồm tài khoản đã xóa)
 */
export async function getStaffListQuery(): Promise<StaffMemberItem[]> {
  try {
    return await prisma.user.findMany({
      where: { role: "STAFF", status: { not: "DELETED" } },
      select: STAFF_MEMBER_SELECT,
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    console.error("Lỗi khi query danh sách nhân viên từ DB:", error);
    throw new Error("STAFF_LIST_FAILED");
  }
}

const DAY = 24 * 60 * 60 * 1000;

/** Số thao tác + lần hoạt động gần nhất (AuditLog do người đó làm + cập nhật công đoạn xưởng) từ một mốc */
async function activityStats(userIds: string[], since: Date) {
  if (userIds.length === 0) return new Map<string, { count: number; last: Date | null }>();
  const [audits, tailoring, lastAudits, lastTailoring] = await Promise.all([
    prisma.auditLog.groupBy({ by: ["actorId"], where: { actorId: { in: userIds }, createdAt: { gte: since } }, _count: { _all: true } }),
    prisma.tailoringLog.groupBy({ by: ["staffId"], where: { staffId: { in: userIds }, createdAt: { gte: since } }, _count: { _all: true } }),
    prisma.auditLog.groupBy({ by: ["actorId"], where: { actorId: { in: userIds } }, _max: { createdAt: true } }),
    prisma.tailoringLog.groupBy({ by: ["staffId"], where: { staffId: { in: userIds } }, _max: { createdAt: true } }),
  ]);
  const stats = new Map<string, { count: number; last: Date | null }>(userIds.map((id) => [id, { count: 0, last: null }]));
  const bump = (id: string | null, count: number, last: Date | null) => {
    const entry = id ? stats.get(id) : undefined;
    if (!entry) return;
    entry.count += count;
    if (last && (!entry.last || last > entry.last)) entry.last = last;
  };
  audits.forEach((row) => bump(row.actorId, row._count._all, null));
  tailoring.forEach((row) => bump(row.staffId, row._count._all, null));
  lastAudits.forEach((row) => bump(row.actorId, 0, row._max.createdAt));
  lastTailoring.forEach((row) => bump(row.staffId, 0, row._max.createdAt));
  return stats;
}

function toStaffRow(member: StaffMemberItem, stats: { count: number; last: Date | null } | undefined): StaffRow {
  return {
    id: member.id,
    name: member.name,
    email: member.email,
    phone: member.phone,
    avatarUrl: member.avatarUrl,
    status: member.status === "LOCKED" ? "LOCKED" : "ACTIVE",
    permissions: member.permissions,
    permissionsUpdatedAt: member.permissionsUpdatedAt?.toISOString() ?? null,
    lastLoginAt: member.lastLoginAt?.toISOString() ?? null,
    createdAt: member.createdAt.toISOString(),
    activity30d: stats?.count ?? 0,
    lastActivityAt: stats?.last?.toISOString() ?? null,
  };
}

/** Màn Nhân sự: danh sách nhân viên kèm số thao tác 30 ngày và lần hoạt động gần nhất */
export async function getStaffBoardQuery(currentUserId: string): Promise<StaffBoardData> {
  const members = await getStaffListQuery();
  const stats = await activityStats(
    members.map((member) => member.id),
    new Date(Date.now() - 30 * DAY)
  );
  return {
    staff: members.map((member) => toStaffRow(member, stats.get(member.id))),
    currentUserId,
    now: new Date().toISOString(),
  };
}

async function getRoleTemplatesList(): Promise<RoleTemplateItem[]> {
  const templates = await prisma.roleTemplate.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      nameEn: true,
      description: true,
      descriptionEn: true,
      permissions: true,
      order: true,
      isSystem: true,
      updatedAt: true,
    },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
  return templates.map((template) => ({ ...template, updatedAt: template.updatedAt.toISOString() }));
}

/** Hồ sơ một nhân viên: quyền, phiên đang mở, 30 hoạt động gần nhất */
export async function getStaffDetailQuery(userId: string): Promise<StaffDetailData | null> {
  const member = await prisma.user.findFirst({
    where: { id: userId, role: "STAFF", status: { not: "DELETED" } },
    select: STAFF_MEMBER_SELECT,
  });
  if (!member) return null;

  const now = new Date();
  const [stats, activeSessions, audits, tailoring, templates] = await Promise.all([
    activityStats([userId], new Date(now.getTime() - 30 * DAY)),
    prisma.userSession.count({ where: { userId, kind: "ADMIN", revokedAt: null, expiresAt: { gt: now } } }),
    prisma.auditLog.findMany({
      where: { actorId: userId },
      select: { id: true, action: true, targetType: true, targetId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.tailoringLog.findMany({
      where: { staffId: userId },
      select: { id: true, status: true, createdAt: true, order: { select: { orderNumber: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    getRoleTemplatesList(),
  ]);

  // Thao tác trên đơn: đổi id đơn thành mã đơn để dễ nhận ra
  const orderIds = audits.filter((log) => log.targetType === "ORDER" && log.targetId).map((log) => log.targetId as string);
  const orders = orderIds.length
    ? await prisma.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, orderNumber: true } })
    : [];
  const orderNumber = new Map(orders.map((order) => [order.id, order.orderNumber]));

  const activities: StaffActivity[] = [
    ...audits.map((log) => ({
      id: `audit-${log.id}`,
      source: "AUDIT" as const,
      action: log.action,
      reference: log.targetType === "ORDER" && log.targetId ? (orderNumber.get(log.targetId) ?? null) : null,
      createdAt: log.createdAt.toISOString(),
    })),
    ...tailoring.map((log) => ({
      id: `tailoring-${log.id}`,
      source: "TAILORING" as const,
      action: log.status,
      reference: log.order.orderNumber,
      createdAt: log.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30);

  return {
    ...toStaffRow(member, stats.get(userId)),
    activeSessions,
    activities,
    templates,
    now: now.toISOString(),
  };
}

const isPermissionList = (value: unknown): value is Permission[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string" && (STAFF_PERMISSIONS as readonly string[]).includes(item));

/** Đọc mảng quyền trong metadata AuditLog (dữ liệu JSON cũ có thể thiếu / sai dạng → coi như rỗng) */
function permissionsIn(metadata: unknown, key: string): Permission[] {
  if (!metadata || typeof metadata !== "object" || !(key in metadata)) return [];
  const value = (metadata as Record<string, unknown>)[key];
  return isPermissionList(value) ? value : [];
}

/** Màn Phân quyền: nhân viên + vai trò mẫu từ DB + 20 lần cấp / đổi quyền gần nhất (ai đổi, cho ai, thêm / bớt quyền gì) */
export async function getRolePermissionsQuery(currentUserId: string): Promise<RolePermissionsData> {
  const [board, templates, logs] = await Promise.all([
    getStaffBoardQuery(currentUserId),
    getRoleTemplatesList(),
    prisma.auditLog.findMany({
      where: { OR: [
        { action: { in: ["STAFF_PERMISSIONS_UPDATED", "STAFF_CREATED"] }, targetType: "USER" },
        { action: { in: ["ROLE_TEMPLATE_CREATED", "ROLE_TEMPLATE_UPDATED", "ROLE_TEMPLATE_DELETED"] }, targetType: "ROLE_TEMPLATE" },
      ] },
      select: { id: true, action: true, targetId: true, metadata: true, createdAt: true, actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const targetIds = [...new Set(logs.map((log) => log.targetId).filter((id): id is string => Boolean(id)))];
  const targets = targetIds.length ? await prisma.user.findMany({ where: { id: { in: targetIds } }, select: { id: true, name: true, email: true } }) : [];
  const targetName = new Map(targets.map((user) => [user.id, user.name || user.email]));

  const history: PermissionChangeLog[] = logs.map((log) => {
    const isTemplate = log.action.startsWith("ROLE_TEMPLATE_");
    const created = log.action === "STAFF_CREATED";
    const templateCreated = log.action === "ROLE_TEMPLATE_CREATED";
    const templateDeleted = log.action === "ROLE_TEMPLATE_DELETED";
    const before = created || templateCreated ? [] : permissionsIn(log.metadata, templateDeleted ? "permissions" : "before");
    const after = templateDeleted ? [] : permissionsIn(log.metadata, created || templateCreated ? "permissions" : "after");
    const metadata = log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata) ? log.metadata : null;
    const templateName = metadata && typeof metadata.name === "string" ? metadata.name : null;
    return {
      id: log.id,
      kind: isTemplate ? (templateCreated ? "TEMPLATE_CREATED" : templateDeleted ? "TEMPLATE_DELETED" : "TEMPLATE_UPDATED") : created ? "CREATED" : "UPDATED",
      actorName: log.actor?.name || log.actor?.email || null,
      targetId: isTemplate ? null : log.targetId,
      targetName: isTemplate ? templateName : log.targetId ? (targetName.get(log.targetId) ?? null) : null,
      added: after.filter((permission) => !before.includes(permission)),
      removed: before.filter((permission) => !after.includes(permission)),
      createdAt: log.createdAt.toISOString(),
    };
  });

  return { ...board, templates, history };
}

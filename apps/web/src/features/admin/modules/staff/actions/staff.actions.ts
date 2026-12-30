"use server";

import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { type z } from "zod";
import { normalizeEmail, normalizeVietnamPhone, type Permission } from "@repo/shared";
import { prisma } from "../../../core/server/db.server";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { recordAudit } from "../../../core/server/audit.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { type CreateStaffInput } from "../types/staff.types";
import { getStaffListQuery, STAFF_MEMBER_SELECT } from "../queries/staff.queries";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import {
  createStaffSchema,
  resetStaffPasswordSchema,
  toggleStaffActiveSchema,
  updateStaffDetailSchema,
  updateStaffPermissionSchema,
  updateStaffPermissionsBatchSchema,
  saveRoleTemplateSchema,
  deleteRoleTemplateSchema,
} from "../schemas/staff.schemas";
import { samePermissions } from "../utils/roleTemplates";

/** Tài khoản nhân viên đang tồn tại (không tác động lên ADMIN hay tài khoản đã xóa) */
/** Màn Nhân sự, hồ sơ và Phân quyền đọc dữ liệu ở Server Component — tải lại sau mỗi thay đổi */
function revalidateStaff(userId?: string) {
  revalidatePath("/[locale]/admin/staff", "page");
  revalidatePath("/[locale]/admin/settings/permissions", "page");
  if (userId) revalidatePath("/[locale]/admin/staff/[id]", "page");
}

async function findStaff(userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, role: "STAFF", status: { not: "DELETED" } },
    select: { id: true, permissions: true, status: true },
  });
}

class PermissionConflictError extends Error {}

/** Tạo hoặc sửa mẫu quyền và ghi audit trong cùng transaction. */
export async function saveRoleTemplateAction(raw: z.input<typeof saveRoleTemplateSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.rolePermissions);
  if (!auth.success) return auth;
  const parsed = parseActionInput(saveRoleTemplateSchema, raw);
  if (!parsed.success) return parsed;
  const { id, expectedUpdatedAt, name, nameEn, description, descriptionEn, permissions } = parsed.data;
  try {
    const ipAddress = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    await prisma.$transaction(async (tx) => {
      const data = { name, nameEn: nameEn || null, description: description || null, descriptionEn: descriptionEn || null, permissions };
      let targetId = id;
      if (id && expectedUpdatedAt) {
        const previous = await tx.roleTemplate.findUnique({ where: { id } });
        const result = await tx.roleTemplate.updateMany({ where: { id, updatedAt: new Date(expectedUpdatedAt) }, data });
        if (!result.count || !previous) throw new PermissionConflictError();
        await tx.auditLog.create({ data: { actorId: auth.user.id, action: "ROLE_TEMPLATE_UPDATED", targetType: "ROLE_TEMPLATE", targetId: id, metadata: { before: previous.permissions, after: permissions, name }, ipAddress } });
      } else {
        const created = await tx.roleTemplate.create({ data: { ...data, code: `CUSTOM_${randomUUID().toUpperCase()}`, isSystem: false } });
        targetId = created.id;
        await tx.auditLog.create({ data: { actorId: auth.user.id, action: "ROLE_TEMPLATE_CREATED", targetType: "ROLE_TEMPLATE", targetId, metadata: { name, permissions }, ipAddress } });
      }
    });
    revalidatePath("/[locale]/admin/settings/permissions", "page");
    return { success: true as const };
  } catch (error) {
    if (error instanceof PermissionConflictError) return { success: false as const, error: "STAFF_PERMISSION_CONFLICT" };
    console.error("Lỗi saveRoleTemplateAction:", error);
    return { success: false as const, error: "STAFF_PERMISSION_UPDATE_FAILED" };
  }
}

/** Xóa mẫu do quản trị viên tạo; mẫu hệ thống được giữ ổn định. */
export async function deleteRoleTemplateAction(raw: z.input<typeof deleteRoleTemplateSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.rolePermissions);
  if (!auth.success) return auth;
  const parsed = parseActionInput(deleteRoleTemplateSchema, raw);
  if (!parsed.success) return parsed;
  try {
    const ipAddress = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    await prisma.$transaction(async (tx) => {
      const template = await tx.roleTemplate.findUnique({ where: { id: parsed.data.id } });
      if (!template || template.isSystem) throw new PermissionConflictError();
      const result = await tx.roleTemplate.deleteMany({ where: { id: template.id, isSystem: false, updatedAt: new Date(parsed.data.expectedUpdatedAt) } });
      if (!result.count) throw new PermissionConflictError();
      await tx.auditLog.create({ data: { actorId: auth.user.id, action: "ROLE_TEMPLATE_DELETED", targetType: "ROLE_TEMPLATE", targetId: template.id, metadata: { name: template.name, permissions: template.permissions }, ipAddress } });
    });
    revalidatePath("/[locale]/admin/settings/permissions", "page");
    return { success: true as const };
  } catch (error) {
    if (error instanceof PermissionConflictError) return { success: false as const, error: "STAFF_PERMISSION_CONFLICT" };
    console.error("Lỗi deleteRoleTemplateAction:", error);
    return { success: false as const, error: "STAFF_PERMISSION_UPDATE_FAILED" };
  }
}

/** Cập nhật và ghi lịch sử cùng giao dịch; từ chối dữ liệu đã thay đổi sau khi mở màn hình. */
async function savePermissions(
  changes: { userId: string; permissions: Permission[]; expectedPermissions: Permission[] }[],
  actorId: string
) {
  const requestHeaders = await headers();
  const ipAddress = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  return prisma.$transaction(async (tx) => {
    const updated = [];
    // Thứ tự cố định giúp tránh deadlock khi hai quản trị viên lưu cùng nhiều nhân viên.
    for (const change of [...changes].sort((a, b) => a.userId.localeCompare(b.userId))) {
      const result = await tx.user.updateMany({
        where: { id: change.userId, role: "STAFF", status: { not: "DELETED" }, permissions: { equals: change.expectedPermissions } },
        data: { permissions: change.permissions, permissionsUpdatedAt: new Date() },
      });
      if (result.count !== 1) throw new PermissionConflictError();
      await tx.auditLog.create({
        data: {
          actorId,
          action: "STAFF_PERMISSIONS_UPDATED",
          targetType: "USER",
          targetId: change.userId,
          metadata: { before: change.expectedPermissions, after: change.permissions },
          ipAddress,
        },
      });
      updated.push({ id: change.userId, permissions: change.permissions });
    }
    return updated;
  });
}

/**
 * Server Action: Lấy danh sách nhân viên kèm theo phân quyền chi tiết
 */
export async function getStaffListAction() {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.staff);
  if (!auth.success) return auth;

  try {
    return { success: true as const, data: await getStaffListQuery() };
  } catch (error) {
    console.error("Lỗi Action getStaffListAction:", error);
    return { success: false as const, error: "STAFF_LIST_FAILED" };
  }
}

/**
 * Server Action: Thay toàn bộ bộ quyền chi tiết của nhân viên
 */
export async function updateStaffPermissionAction(userId: string, permissions: Permission[], expectedPermissions: Permission[]) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.staff);
  if (!auth.success) return auth;

  const input = parseActionInput(updateStaffPermissionSchema, { userId, permissions, expectedPermissions });
  if (!input.success) return input;

  try {
    const [updated] = await savePermissions([input.data], auth.user.id);

    revalidateStaff(userId);

    return { success: true as const, data: updated };
  } catch (error) {
    if (error instanceof PermissionConflictError) return { success: false as const, error: "STAFF_PERMISSION_CONFLICT" };
    console.error("Lỗi Action updateStaffPermissionAction:", error);
    return { success: false as const, error: "STAFF_PERMISSION_UPDATE_FAILED" };
  }
}

/**
 * Server Action: Khóa hoặc mở khóa tài khoản nhân viên. Khóa -> thu hồi ngay mọi phiên (cả storefront lẫn quản trị).
 */
export async function toggleStaffActiveAction(userId: string, isActive: boolean) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.staff);
  if (!auth.success) return auth;

  const input = parseActionInput(toggleStaffActiveSchema, { userId, isActive });
  if (!input.success) return input;

  if (userId === auth.user.id) {
    return { success: false as const, error: "CANNOT_DEACTIVATE_SELF" };
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: userId, role: "STAFF", status: { not: "DELETED" } },
        data: isActive
          ? { status: "ACTIVE", lockedAt: null, lockedReason: null }
          : { status: "LOCKED", lockedAt: new Date() },
      });
      if (result.count !== 1) return null;
      if (!isActive) {
        await tx.userSession.deleteMany({ where: { userId } });
      }
      return { id: userId, status: (isActive ? "ACTIVE" : "LOCKED") as "ACTIVE" | "LOCKED" };
    });
    if (!updated) {
      return { success: false as const, error: "STAFF_ONLY_OPERATION" };
    }

    await recordAudit({
      actorId: auth.user.id,
      action: isActive ? "STAFF_UNLOCKED" : "STAFF_LOCKED",
      targetType: "USER",
      targetId: userId,
    });

    revalidateStaff(userId);

    return { success: true as const, data: updated };
  } catch (error) {
    console.error("Lỗi Action toggleStaffActiveAction:", error);
    return { success: false as const, error: "STAFF_STATUS_UPDATE_FAILED" };
  }
}

/**
 * Server Action: Lưu thay đổi quyền và trạng thái khóa/mở khóa ở màn chi tiết nhân viên trong một transaction.
 * Chỉ ghi dữ liệu và AuditLog cho phần thực sự thay đổi; khóa tài khoản sẽ thu hồi ngay mọi phiên đăng nhập.
 */
export async function updateStaffDetailAction(raw: z.input<typeof updateStaffDetailSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.staff);
  if (!auth.success) return auth;

  const input = parseActionInput(updateStaffDetailSchema, raw);
  if (!input.success) return input;

  const { userId, permissions, expectedPermissions, isLocked } = input.data;

  try {
    const target = await findStaff(userId);
    if (!target) {
      return { success: false as const, error: "STAFF_ONLY_OPERATION" };
    }

    const permissionsChanged = !samePermissions(permissions, target.permissions);
    const currentLocked = target.status === "LOCKED";
    const lockChanged = isLocked !== currentLocked;

    if (lockChanged && userId === auth.user.id) {
      return { success: false as const, error: "CANNOT_DEACTIVATE_SELF" };
    }

    const ipAddress = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      if (permissionsChanged) {
        const result = await tx.user.updateMany({
          where: {
            id: userId,
            role: "STAFF",
            status: { not: "DELETED" },
            permissions: { equals: expectedPermissions },
          },
          data: { permissions, permissionsUpdatedAt: now },
        });
        if (result.count !== 1) throw new PermissionConflictError();

        await tx.auditLog.create({
          data: {
            actorId: auth.user.id,
            action: "STAFF_PERMISSIONS_UPDATED",
            targetType: "USER",
            targetId: userId,
            metadata: { before: expectedPermissions, after: permissions },
            ipAddress,
          },
        });
      }

      if (lockChanged) {
        const lockResult = await tx.user.updateMany({
          where: { id: userId, role: "STAFF", status: { not: "DELETED" } },
          data: isLocked
            ? { status: "LOCKED", lockedAt: now }
            : { status: "ACTIVE", lockedAt: null, lockedReason: null },
        });
        if (lockResult.count !== 1) throw new PermissionConflictError();
        if (isLocked) {
          await tx.userSession.deleteMany({ where: { userId } });
        }
        await tx.auditLog.create({
          data: {
            actorId: auth.user.id,
            action: isLocked ? "STAFF_LOCKED" : "STAFF_UNLOCKED",
            targetType: "USER",
            targetId: userId,
            ipAddress,
          },
        });
      }

      return {
        id: userId,
        permissions: permissionsChanged ? permissions : target.permissions,
        status: (lockChanged ? (isLocked ? "LOCKED" : "ACTIVE") : target.status) as "ACTIVE" | "LOCKED",
      };
    });

    revalidateStaff(userId);

    return { success: true as const, data: updated };
  } catch (error) {
    if (error instanceof PermissionConflictError) {
      return { success: false as const, error: "STAFF_PERMISSION_CONFLICT" };
    }
    console.error("Lỗi Action updateStaffDetailAction:", error);
    return { success: false as const, error: "STAFF_PERMISSION_UPDATE_FAILED" };
  }
}

/**
 * Server Action: Super Admin đặt lại mật khẩu cho nhân viên (khi nhân viên quên và không tự khôi phục được).
 * Mọi phiên của nhân viên bị thu hồi — nhân viên đăng nhập lại bằng mật khẩu mới.
 */
export async function resetStaffPasswordAction(raw: z.input<typeof resetStaffPasswordSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.staff);
  if (!auth.success) return auth;

  const input = parseActionInput(resetStaffPasswordSchema, raw);
  if (!input.success) return input;
  const { userId, newPassword } = input.data;

  try {
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: userId, role: "STAFF", status: { not: "DELETED" } },
        data: { passwordHash, passwordChangedAt: new Date() },
      });
      if (result.count !== 1) return false;
      await tx.userSession.deleteMany({ where: { userId } });
      return true;
    });
    if (!updated) {
      return { success: false as const, error: "STAFF_ONLY_OPERATION" };
    }

    await recordAudit({ actorId: auth.user.id, action: "STAFF_PASSWORD_RESET", targetType: "USER", targetId: userId });

    return { success: true as const };
  } catch (error) {
    console.error("Lỗi Action resetStaffPasswordAction:", error);
    return { success: false as const, error: "STAFF_PASSWORD_RESET_FAILED" };
  }
}

/**
 * Server Action: Super Admin tạo tài khoản nhân viên (role STAFF) kèm bộ quyền chi tiết ban đầu.
 * Email do ADMIN cấp được coi là đã xác minh; nhân viên dùng cùng tài khoản này để mua hàng ở storefront.
 */
export async function createStaffAction(raw: CreateStaffInput) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.staff);
  if (!auth.success) return auth;

  const parsed = parseActionInput(createStaffSchema, raw);
  if (!parsed.success) return parsed;

  const { name, password, permissions } = parsed.data;
  const email = normalizeEmail(parsed.data.email);
  const phone = normalizeVietnamPhone(parsed.data.phone) || null;

  try {
    const [emailOwner, phoneOwner] = await Promise.all([
      prisma.user.findUnique({ where: { email }, select: { id: true } }),
      phone ? prisma.user.findUnique({ where: { phone }, select: { id: true } }) : null,
    ]);
    if (emailOwner) return { success: false as const, error: "EMAIL_ALREADY_EXISTS" };
    if (phoneOwner) return { success: false as const, error: "PHONE_ALREADY_EXISTS" };

    const now = new Date();
    const created = await prisma.user.create({
      data: {
        name,
        email,
        emailVerifiedAt: now,
        phone,
        passwordHash: await bcrypt.hash(password, 10),
        passwordChangedAt: now,
        role: "STAFF",
        permissions,
        permissionsUpdatedAt: now,
      },
      select: STAFF_MEMBER_SELECT,
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "STAFF_CREATED",
      targetType: "USER",
      targetId: created.id,
      metadata: { permissions },
    });

    revalidateStaff(created.id);

    return { success: true as const, data: created };
  } catch (error) {
    console.error("Lỗi Action createStaffAction:", error);
    return { success: false as const, error: "STAFF_CREATE_FAILED" };
  }
}

/**
 * Server Action: lưu quyền nhiều nhân viên một lần (màn Phân quyền soạn xong mới lưu). Chạy trong một transaction —
 * một người không hợp lệ thì không ai bị đổi; mỗi người một dòng AuditLog trước → sau như khi đổi lẻ.
 */
export async function updateStaffPermissionsBatchAction(raw: z.input<typeof updateStaffPermissionsBatchSchema>) {
  const auth = await authorizeAdminAction(ADMIN_MODULE_ACCESS.rolePermissions);
  if (!auth.success) return auth;

  const input = parseActionInput(updateStaffPermissionsBatchSchema, raw);
  if (!input.success) return input;

  try {
    const updated = await savePermissions(input.data.changes, auth.user.id);

    revalidateStaff();
    revalidatePath("/[locale]/admin/staff/[id]", "page");

    return { success: true as const, data: updated };
  } catch (error) {
    if (error instanceof PermissionConflictError) return { success: false as const, error: "STAFF_PERMISSION_CONFLICT" };
    console.error("Lỗi Action updateStaffPermissionsBatchAction:", error);
    return { success: false as const, error: "STAFF_PERMISSION_UPDATE_FAILED" };
  }
}

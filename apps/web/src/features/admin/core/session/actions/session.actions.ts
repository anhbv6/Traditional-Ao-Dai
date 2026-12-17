"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { normalizeVietnamPhone } from "@repo/shared";
import { newPasswordSchema, vietnamPhoneSchema } from "@repo/shared/validation";
import { prisma } from "../../server/db.server";
import { parseActionInput } from "../../server/actionInput";
import { recordAudit } from "../../server/audit.server";
import {
  ADMIN_SESSION_USER_SELECT,
  authorizeAdminAction,
  checkAuthAdmin,
  type AdminSessionUser,
} from "../../server/adminAuth.server";

/**
 * Server Action: Lấy thông tin phiên Admin/Staff hiện tại (thay cho localStorage `admin_user`).
 * Trả về null khi chưa đăng nhập hoặc phiên đã hết hạn / bị thu hồi.
 */
export async function getAdminSessionAction(): Promise<AdminSessionUser | null> {
  const result = await checkAuthAdmin();
  return result.isAuthenticated ? result.user : null;
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "NAME_REQUIRED"),
  phone: vietnamPhoneSchema.optional().or(z.literal("")),
  avatarUrl: z.string().url("AVATAR_URL_INVALID").optional().or(z.literal("")),
});

/**
 * Server Action: Admin/Staff tự cập nhật hồ sơ (tên, SĐT, ảnh đại diện)
 */
export async function updateAdminProfileAction(input: z.input<typeof updateProfileSchema>) {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  const parsed = parseActionInput(updateProfileSchema, input);
  if (!parsed.success) return parsed;

  try {
    const phone = normalizeVietnamPhone(parsed.data.phone) || null;
    const phoneChanged = phone !== (auth.user.phone ?? null);
    if (phone) {
      const phoneOwner = await prisma.user.findUnique({ where: { phone }, select: { id: true } });
      if (phoneOwner && phoneOwner.id !== auth.user.id) {
        return { success: false as const, error: "PHONE_ALREADY_EXISTS" };
      }
    }

    const updated = await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        name: parsed.data.name,
        phone,
        // Đổi SĐT trực tiếp ở hồ sơ admin không qua OTP -> xóa trạng thái xác minh SĐT cũ
        ...(phoneChanged ? { phoneVerifiedAt: null } : {}),
        avatarUrl: parsed.data.avatarUrl || null,
      },
      select: ADMIN_SESSION_USER_SELECT,
    });

    await recordAudit({
      actorId: auth.user.id,
      action: "ADMIN_PROFILE_UPDATED",
      targetType: "USER",
      targetId: auth.user.id,
      metadata: { phoneChanged },
    });

    return { success: true as const, data: updated };
  } catch (error) {
    console.error("Lỗi updateAdminProfileAction:", error);
    return { success: false as const, error: "PROFILE_UPDATE_FAILED" };
  }
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "CURRENT_PASSWORD_REQUIRED"),
  newPassword: newPasswordSchema,
});

/**
 * Server Action: Admin/Staff đổi mật khẩu — thu hồi mọi phiên khác (cả storefront), giữ phiên quản trị hiện tại
 */
export async function changeAdminPasswordAction(input: z.input<typeof changePasswordSchema>) {
  const auth = await authorizeAdminAction();
  if (!auth.success) return auth;

  const parsed = parseActionInput(changePasswordSchema, input);
  if (!parsed.success) return parsed;

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { passwordHash: true },
    });

    if (!user?.passwordHash || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) {
      return { success: false as const, error: "CURRENT_PASSWORD_INCORRECT" };
    }

    const hashedPassword = await bcrypt.hash(parsed.data.newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: auth.user.id },
        data: { passwordHash: hashedPassword, passwordChangedAt: new Date() },
      }),
      prisma.userSession.deleteMany({
        where: { userId: auth.user.id, id: { not: auth.sessionId } },
      }),
    ]);

    await recordAudit({
      actorId: auth.user.id,
      action: "ADMIN_PASSWORD_CHANGED",
      targetType: "USER",
      targetId: auth.user.id,
    });

    return { success: true as const };
  } catch (error) {
    console.error("Lỗi changeAdminPasswordAction:", error);
    return { success: false as const, error: "CHANGE_PASSWORD_FAILED" };
  }
}

/**
 * Server Action: Đếm số hội thoại "Chat với cửa hàng" đang có tin chưa đọc để hiển thị badge trên sidebar.
 */
export async function getUnreadSupportChatCountAction(): Promise<number> {
  const auth = await authorizeAdminAction({ permission: "MANAGE_ORDERS" });
  if (!auth.success) return 0;
  try {
    return await prisma.supportConversation.count({
      where: { unreadByAdmin: { gt: 0 } },
    });
  } catch {
    return 0;
  }
}

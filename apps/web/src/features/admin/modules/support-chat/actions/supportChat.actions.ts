"use server";

import { revalidatePath } from "next/cache";
import { type z } from "zod";
import { parseActionInput } from "@/features/admin/core/server/actionInput";
import { authorizeAdminAction } from "../../../core/server/adminAuth.server";
import { prisma } from "../../../core/server/db.server";
import { ADMIN_MODULE_ACCESS } from "../../../core/session/permissions";
import { getSupportChatDeskQuery, getSupportConversationDetailQuery } from "../queries/supportChat.queries";
import {
  assignSupportConversationSchema,
  conversationIdSchema,
  replySupportConversationSchema,
  updateSupportStatusSchema,
} from "../schemas/supportChat.schemas";

const ACCESS = ADMIN_MODULE_ACCESS.supportChat;

/** Đọc lại danh sách hội thoại cho polling phía client */
export async function getSupportChatDeskAction() {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;

  try {
    return { success: true as const, data: await getSupportChatDeskQuery(auth.user.id) };
  } catch (error) {
    console.error("Lỗi getSupportChatDeskAction:", error);
    return { success: false as const, error: "SUPPORT_CHAT_LOAD_FAILED" };
  }
}

/** Mở chi tiết 1 hội thoại và đánh dấu nhân viên đã đọc (`unreadByAdmin = 0`) */
export async function getSupportConversationAction(raw: z.input<typeof conversationIdSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(conversationIdSchema, raw);
  if (!input.success) return input;

  try {
    await prisma.supportConversation.updateMany({
      where: { id: input.data.conversationId, unreadByAdmin: { gt: 0 } },
      data: { unreadByAdmin: 0 },
    });
    const detail = await getSupportConversationDetailQuery(input.data.conversationId);
    if (!detail) return { success: false as const, error: "SUPPORT_CHAT_NOT_FOUND" };
    return { success: true as const, data: detail };
  } catch (error) {
    console.error("Lỗi getSupportConversationAction:", error);
    return { success: false as const, error: "SUPPORT_CHAT_LOAD_FAILED" };
  }
}

/** Nhân viên gửi phản hồi (text và/hoặc ảnh) cho khách hàng */
export async function replySupportConversationAction(raw: z.input<typeof replySupportConversationSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(replySupportConversationSchema, raw);
  if (!input.success) return input;

  const { conversationId, content, attachments } = input.data;
  const senderName = auth.user.name || auth.user.email || "Thiên Canh";
  const preview = content.trim().slice(0, 120) || "[Đã gửi hình ảnh]";

  try {
    const existing = await prisma.supportConversation.findUnique({
      where: { id: conversationId },
      select: { id: true, assignedStaffId: true },
    });
    if (!existing) return { success: false as const, error: "SUPPORT_CHAT_NOT_FOUND" };

    const now = new Date();
    await prisma.$transaction([
      prisma.supportMessage.create({
        data: {
          conversationId,
          senderType: "STAFF",
          senderId: auth.user.id,
          senderName,
          content,
          attachments,
        },
      }),
      prisma.supportConversation.update({
        where: { id: conversationId },
        data: {
          status: "WAITING_CUSTOMER",
          assignedStaffId: existing.assignedStaffId ?? auth.user.id,
          unreadByAdmin: 0,
          unreadByCustomer: { increment: 1 },
          lastMessagePreview: preview,
          lastMessageAt: now,
        },
      }),
    ]);

    revalidatePath("/admin/support-chat");
    const detail = await getSupportConversationDetailQuery(conversationId);
    if (!detail) return { success: false as const, error: "SUPPORT_CHAT_NOT_FOUND" };
    return { success: true as const, data: detail };
  } catch (error) {
    console.error("Lỗi replySupportConversationAction:", error);
    return { success: false as const, error: "SUPPORT_CHAT_REPLY_FAILED" };
  }
}

/** Nhận hoặc bỏ nhận phụ trách hội thoại (tránh 2 nhân viên trả lời trùng 1 khách) */
export async function assignSupportConversationAction(raw: z.input<typeof assignSupportConversationSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(assignSupportConversationSchema, raw);
  if (!input.success) return input;

  try {
    await prisma.supportConversation.update({
      where: { id: input.data.conversationId },
      data: { assignedStaffId: input.data.assignToMe ? auth.user.id : null },
    });
    revalidatePath("/admin/support-chat");
    const detail = await getSupportConversationDetailQuery(input.data.conversationId);
    if (!detail) return { success: false as const, error: "SUPPORT_CHAT_NOT_FOUND" };
    return { success: true as const, data: detail };
  } catch (error) {
    console.error("Lỗi assignSupportConversationAction:", error);
    return { success: false as const, error: "SUPPORT_CHAT_UPDATE_FAILED" };
  }
}

/** Đánh dấu đã xong (RESOLVED) hoặc mở lại (OPEN) */
export async function updateSupportConversationStatusAction(raw: z.input<typeof updateSupportStatusSchema>) {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return auth;
  const input = parseActionInput(updateSupportStatusSchema, raw);
  if (!input.success) return input;

  try {
    await prisma.supportConversation.update({
      where: { id: input.data.conversationId },
      data: { status: input.data.status, unreadByAdmin: 0 },
    });
    revalidatePath("/admin/support-chat");
    const detail = await getSupportConversationDetailQuery(input.data.conversationId);
    if (!detail) return { success: false as const, error: "SUPPORT_CHAT_NOT_FOUND" };
    return { success: true as const, data: detail };
  } catch (error) {
    console.error("Lỗi updateSupportConversationStatusAction:", error);
    return { success: false as const, error: "SUPPORT_CHAT_UPDATE_FAILED" };
  }
}

/** Đếm số hội thoại đang có tin chưa đọc để hiện chấm/số trên sidebar */
export async function getUnreadSupportCountAction() {
  const auth = await authorizeAdminAction(ACCESS);
  if (!auth.success) return { success: true as const, data: 0 };

  try {
    const count = await prisma.supportConversation.count({
      where: { unreadByAdmin: { gt: 0 } },
    });
    return { success: true as const, data: count };
  } catch {
    return { success: true as const, data: 0 };
  }
}

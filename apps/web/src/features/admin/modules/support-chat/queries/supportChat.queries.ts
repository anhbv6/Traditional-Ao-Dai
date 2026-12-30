import { toVnd } from "@repo/shared";
import { prisma } from "../../../core/server/db.server";
import {
  type SupportChatDeskData,
  type SupportConversationDetail,
  type SupportConversationListItem,
  type SupportCustomerContext,
} from "../types/supportChat.types";

function toListItem(row: {
  id: string;
  status: "OPEN" | "WAITING_CUSTOMER" | "RESOLVED";
  customerId: string | null;
  guestName: string | null;
  guestPhone: string | null;
  assignedStaffId: string | null;
  unreadByAdmin: number;
  lastMessagePreview: string | null;
  lastMessageAt: Date;
  customer: { name: string | null; email: string | null; phone: string | null } | null;
  assignedStaff: { name: string | null; email: string | null } | null;
}): SupportConversationListItem {
  const isGuest = !row.customerId;
  const displayName = row.customer?.name || row.guestName || row.customer?.phone || row.guestPhone || row.customer?.email || "Khách vãng lai";
  const contactLine = row.customer?.phone || row.customer?.email || row.guestPhone || null;

  return {
    id: row.id,
    status: row.status,
    customerId: row.customerId,
    displayName,
    contactLine,
    isGuest,
    assignedStaffId: row.assignedStaffId,
    assignedStaffName: row.assignedStaff?.name || row.assignedStaff?.email || null,
    unreadByAdmin: row.unreadByAdmin,
    lastMessagePreview: row.lastMessagePreview,
    lastMessageAt: row.lastMessageAt.toISOString(),
  };
}

/** Danh sách 100 hội thoại gần nhất cho bàn tiếp nhận Hộp thư khách hàng */
export async function getSupportChatDeskQuery(currentUserId: string): Promise<SupportChatDeskData> {
  const rows = await prisma.supportConversation.findMany({
    select: {
      id: true,
      status: true,
      customerId: true,
      guestName: true,
      guestPhone: true,
      assignedStaffId: true,
      unreadByAdmin: true,
      lastMessagePreview: true,
      lastMessageAt: true,
      customer: { select: { name: true, email: true, phone: true } },
      assignedStaff: { select: { name: true, email: true } },
    },
    orderBy: [{ unreadByAdmin: "desc" }, { lastMessageAt: "desc" }],
    take: 100,
  });

  return {
    currentUserId,
    conversations: rows.map(toListItem),
  };
}

/** Chi tiết 1 hội thoại kèm tối đa 80 tin nhắn gần nhất và ngữ cảnh khách hàng (số đo + 3 đơn gần nhất) */
export async function getSupportConversationDetailQuery(
  conversationId: string
): Promise<SupportConversationDetail | null> {
  const row = await prisma.supportConversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      status: true,
      customerId: true,
      guestName: true,
      guestPhone: true,
      assignedStaffId: true,
      unreadByAdmin: true,
      lastMessagePreview: true,
      lastMessageAt: true,
      customer: { select: { id: true, name: true, email: true, phone: true } },
      assignedStaff: { select: { name: true, email: true } },
      messages: {
        select: {
          id: true,
          senderType: true,
          senderName: true,
          content: true,
          attachments: true,
          createdAt: true,
        },
        // Lấy 80 tin nhắn MỚI NHẤT rồi đảo lại theo thứ tự thời gian tăng dần để không mất tin khi hội thoại > 80 tin
        orderBy: { createdAt: "desc" },
        take: 80,
      },
    },
  });

  if (!row) return null;
  const chronologicalMessages = [...row.messages].reverse();

  let customerContext: SupportCustomerContext | null = null;
  if (row.customer) {
    const [measurement, recentOrders] = await Promise.all([
      prisma.userMeasurement.findFirst({
        where: { userId: row.customer.id },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        select: { profileName: true, height: true, weight: true, bust: true, waist: true, hips: true },
      }),
      prisma.order.findMany({
        where: { userId: row.customer.id },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true,
          orderNumber: true,
          orderStatus: true,
          totalAmount: true,
          isTailored: true,
          createdAt: true,
        },
      }),
    ]);

    customerContext = {
      id: row.customer.id,
      name: row.customer.name,
      email: row.customer.email,
      phone: row.customer.phone,
      measurement,
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        orderStatus: o.orderStatus,
        totalAmount: toVnd(o.totalAmount),
        isTailored: o.isTailored,
        createdAt: o.createdAt.toISOString(),
      })),
    };
  }

  return {
    ...toListItem(row),
    messages: chronologicalMessages.map((m) => ({
      id: m.id,
      senderType: m.senderType,
      senderName: m.senderName,
      content: m.content,
      attachments: m.attachments,
      createdAt: m.createdAt.toISOString(),
    })),
    customerContext,
  };
}

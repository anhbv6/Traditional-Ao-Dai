import { type ApiResponse, type Locale } from "@repo/shared";
import { apiClient } from "@/lib/api-client";
import { type ChatMessage } from "../types/chat.types";

export interface CustomerAssistantReply {
  reply: string;
  interactionId: string | null;
}

export interface ShopConversationPayload {
  id: string | null;
  status: "OPEN" | "WAITING_CUSTOMER" | "RESOLVED";
  unreadByCustomer: number;
  messages: ChatMessage[];
}

/**
 * Gửi câu hỏi tới Trợ lý AI tư vấn sản phẩm công khai cho khách hàng (Storefront)
 */
export async function sendCustomerAssistantMessageApi(payload: {
  message: string;
  locale: Locale;
  previousInteractionId?: string | null;
}): Promise<CustomerAssistantReply> {
  const body = await apiClient.post<ApiResponse<CustomerAssistantReply>>("/api/assistant/chat", payload, {
    skipAuth: true,
    retryOnUnauthorized: false,
  });
  if (body.status !== "success" || !body.data?.reply) {
    throw new Error("ASSISTANT_REQUEST_FAILED");
  }
  return body.data;
}

/**
 * Lấy hội thoại "Chat với cửa hàng" hiện tại của khách (tự dùng Bearer nếu đã đăng nhập hoặc cookie guest)
 */
export async function getShopConversationApi(markRead = true): Promise<ShopConversationPayload> {
  const body = await apiClient.get<ApiResponse<ShopConversationPayload>>(
    `/api/chat/conversation?markRead=${markRead ? "1" : "0"}`,
    { retryOnUnauthorized: false }
  );
  if (body.status !== "success" || !body.data) {
    throw new Error("CHAT_CONVERSATION_LOAD_FAILED");
  }
  return body.data;
}

/**
 * Khách hàng gửi tin nhắn tới kênh "Chat với cửa hàng"
 */
export async function sendShopMessageApi(payload: {
  content: string;
  attachments?: string[];
  locale: Locale;
}): Promise<{ conversationId: string; messages: ChatMessage[] }> {
  const body = await apiClient.post<ApiResponse<{ conversationId: string; messages: ChatMessage[] }>>(
    "/api/chat/messages",
    payload,
    { retryOnUnauthorized: false }
  );
  if (body.status !== "success" || !body.data) {
    throw new Error("CHAT_MESSAGE_SEND_FAILED");
  }
  return body.data;
}

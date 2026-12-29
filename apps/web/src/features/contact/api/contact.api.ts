import { type ApiResponse, type Locale, normalizeVietnamPhone } from "@repo/shared";
import { apiClient } from "@/lib/api-client";
import type { ContactFormValues } from "../types/contact.types";

export interface SendContactMessageInput {
  values: ContactFormValues;
  topicLabel?: string;
  locale: Locale;
}

interface ChatMessageSentData {
  conversationId: string;
}

/**
 * Gửi lời nhắn tư vấn vào hộp thư Chăm sóc khách hàng của Admin (`POST /api/chat/messages`).
 * Hoạt động cho cả khách đã đăng nhập lẫn khách vãng lai (đồng thời gắn cookie chat để nhận phản hồi).
 */
export async function sendContactMessage({
  values,
  topicLabel,
  locale,
}: SendContactMessageInput): Promise<ChatMessageSentData> {
  const name = values.name.trim();
  const contactInfo = values.contactInfo.trim();
  const message = values.message.trim();
  const normalizedPhone = normalizeVietnamPhone(contactInfo) || undefined;

  const headerParts = [locale === "en" ? "Contact form" : "Biểu mẫu Liên hệ"];
  if (topicLabel) headerParts.push(topicLabel);
  const metaLines = [
    `[${headerParts.join(" · ")}]`,
    `${locale === "en" ? "Name" : "Khách"}: ${name}`,
    `${locale === "en" ? "Contact" : "Liên hệ"}: ${contactInfo}`,
  ];
  const content = `${metaLines.join("\n")}\n\n${message}`.slice(0, 1000);

  const response = await apiClient.post<ApiResponse<ChatMessageSentData>>("/api/chat/messages", {
    content,
    attachments: [],
    guestName: name.slice(0, 80),
    ...(normalizedPhone ? { guestPhone: normalizedPhone } : {}),
    locale,
  });

  if (response.status !== "success" || !response.data) {
    throw new Error(response.message || "DEFAULT_ERROR");
  }
  return response.data;
}

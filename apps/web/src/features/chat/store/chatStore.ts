"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { type Locale } from "@repo/shared";
import { sendCustomerAssistantMessageApi } from "../api/chat.api";
import { type ChatChannel, type ChatMessage } from "../types/chat.types";

interface ChatState {
  /** Kênh đang mở; `null` = đóng khung chat */
  openChannel: ChatChannel | null;
  /** Tin nhắn phát sinh trong phiên (tin chào mẫu lấy từ data, không lưu ở đây) */
  messages: Record<ChatChannel, ChatMessage[]>;
  /** Mã phiên Interactions API của Gemini cho kênh AI */
  aiInteractionId: string | null;
  /** Bên kia đang soạn tin */
  typing: Record<ChatChannel, boolean>;
  /** Kênh đã được mở ít nhất một lần (để ẩn chấm "tin mới" của tin chào) */
  seen: Record<ChatChannel, boolean>;
  /** Số tin trả lời đến lúc khung chat của kênh đó đang đóng */
  unread: Record<ChatChannel, number>;

  open: (channel: ChatChannel) => void;
  close: () => void;
  /** Xóa lịch sử tin nhắn của một kênh (cũng đặt lại phiên Gemini nếu là kênh AI) */
  clearChannel: (channel: ChatChannel) => void;
  /** Gửi tin của khách cho kênh nhắn trực tiếp với tiệm (mock) */
  send: (channel: ChatChannel, content: string, reply: string, delay: number) => void;
  /** Gửi tin của khách tới Trợ lý AI Gemini (chỉ tư vấn sản phẩm công khai) */
  sendAi: (content: string, locale: Locale, fallbackError: string, rateLimitError: string) => Promise<void>;
}

const createId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function isRateLimitError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("status" in error && error.status === 429) return true;
  if ("statusCode" in error && error.statusCode === 429) return true;
  if ("response" in error) {
    const response = error.response;
    if (typeof response === "object" && response !== null && "status" in response && response.status === 429) {
      return true;
    }
  }
  return false;
}

/**
 * Trạng thái chat nổi góc màn hình. Kênh AI gọi Gemini API thật qua `/api/assistant/chat`
 * và lưu lịch sử hội thoại cục bộ trong localStorage (`skipHydration: true` để tránh hydration mismatch).
 */
export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      openChannel: null,
      messages: { shop: [], ai: [] },
      aiInteractionId: null,
      typing: { shop: false, ai: false },
      seen: { shop: false, ai: false },
      unread: { shop: 0, ai: 0 },

      open: (channel) =>
        set((state) => ({
          openChannel: channel,
          seen: { ...state.seen, [channel]: true },
          unread: { ...state.unread, [channel]: 0 },
        })),
      close: () => set({ openChannel: null }),

      clearChannel: (channel) =>
        set((state) => ({
          messages: { ...state.messages, [channel]: [] },
          ...(channel === "ai" ? { aiInteractionId: null } : {}),
          typing: { ...state.typing, [channel]: false },
        })),

      send: (channel, content, reply, delay) => {
        const message: ChatMessage = { id: createId("me"), sender: "me", content, sentAt: new Date().toISOString() };
        set((state) => ({
          messages: { ...state.messages, [channel]: [...state.messages[channel], message] },
          typing: { ...state.typing, [channel]: true },
        }));

        setTimeout(() => {
          const answer: ChatMessage = { id: createId("agent"), sender: "agent", content: reply, sentAt: new Date().toISOString() };
          set((state) => ({
            messages: { ...state.messages, [channel]: [...state.messages[channel], answer] },
            typing: { ...state.typing, [channel]: false },
            unread: state.openChannel === channel ? state.unread : { ...state.unread, [channel]: state.unread[channel] + 1 },
          }));
        }, delay);
      },

      sendAi: async (content, locale, fallbackError, rateLimitError) => {
        const message: ChatMessage = { id: createId("me"), sender: "me", content, sentAt: new Date().toISOString() };
        const previousInteractionId = get().aiInteractionId;

        set((state) => ({
          messages: { ...state.messages, ai: [...state.messages.ai, message] },
          typing: { ...state.typing, ai: true },
        }));

        try {
          const result = await sendCustomerAssistantMessageApi({
            message: content,
            locale,
            previousInteractionId,
          });
          const answer: ChatMessage = {
            id: createId("agent"),
            sender: "agent",
            content: result.reply,
            sentAt: new Date().toISOString(),
          };
          set((state) => ({
            messages: { ...state.messages, ai: [...state.messages.ai, answer] },
            aiInteractionId: result.interactionId ?? state.aiInteractionId,
            typing: { ...state.typing, ai: false },
            unread: state.openChannel === "ai" ? state.unread : { ...state.unread, ai: state.unread.ai + 1 },
          }));
        } catch (error) {
          const answer: ChatMessage = {
            id: createId("agent"),
            sender: "agent",
            content: isRateLimitError(error) ? rateLimitError : fallbackError,
            sentAt: new Date().toISOString(),
          };
          set((state) => ({
            messages: { ...state.messages, ai: [...state.messages.ai, answer] },
            typing: { ...state.typing, ai: false },
            unread: state.openChannel === "ai" ? state.unread : { ...state.unread, ai: state.unread.ai + 1 },
          }));
        }
      },
    }),
    {
      name: "thiencanh-customer-chat-v1",
      skipHydration: true,
      partialize: (state) => ({
        messages: { shop: state.messages.shop.slice(-40), ai: state.messages.ai.slice(-40) },
        aiInteractionId: state.aiInteractionId,
      }),
    }
  )
);

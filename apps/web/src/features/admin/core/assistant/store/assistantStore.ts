"use client";

import { create } from "zustand";
import { type Locale } from "@repo/shared";
import {
  clearAdminAssistantHistoryAction,
  deleteAdminAssistantThreadAction,
  getAdminAssistantThreadAction,
  listAdminAssistantThreadsAction,
  sendAdminAssistantAction,
} from "../actions/assistant.actions";
import { type AssistantMessage, type AssistantThreadSummary } from "../types/assistant.types";

interface AssistantState {
  isOpen: boolean;
  view: "chat" | "history";
  threadId: string | null;
  messages: AssistantMessage[];
  /** Mã phiên Interactions API của Gemini để nối ngữ cảnh nhiều lượt */
  interactionId: string | null;
  /** Danh sách các cuộc trò chuyện cũ lưu trong DB */
  threads: AssistantThreadSummary[];
  isLoadingHistory: boolean;
  /** Trợ lý đang gọi Gemini để soạn câu trả lời */
  isTyping: boolean;

  open: () => void;
  close: () => void;
  setView: (view: "chat" | "history") => void;
  loadThreads: () => Promise<void>;
  openThread: (threadId: string) => Promise<void>;
  deleteThread: (threadId: string) => Promise<void>;
  clearHistory: () => Promise<void>;
  /** Gửi tin tới Server Action Gemini và lưu vào DB */
  send: (content: string, locale: Locale, fallbackError: string) => Promise<void>;
  /** Bắt đầu cuộc trò chuyện mới (không xóa lịch sử cũ) */
  reset: () => void;
}

let activeRequestId = 0;

/**
 * Trạng thái trợ lý AI khu quản trị — đồng bộ lịch sử cuộc trò chuyện với PostgreSQL theo từng tài khoản.
 */
export const useAssistantStore = create<AssistantState>()((set, get) => ({
  isOpen: false,
  view: "chat",
  threadId: null,
  messages: [],
  interactionId: null,
  threads: [],
  isLoadingHistory: false,
  isTyping: false,

  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  setView: (view) => set({ view }),

  loadThreads: async () => {
    set({ isLoadingHistory: true });
    try {
      const res = await listAdminAssistantThreadsAction();
      if (res.success) {
        set({ threads: res.data, isLoadingHistory: false });
      } else {
        set({ isLoadingHistory: false });
      }
    } catch {
      set({ isLoadingHistory: false });
    }
  },

  openThread: async (threadId) => {
    set({ isLoadingHistory: true });
    try {
      const res = await getAdminAssistantThreadAction({ threadId });
      if (res.success) {
        activeRequestId += 1;
        set({
          threadId: res.data.id,
          messages: res.data.messages,
          interactionId: res.data.interactionId,
          view: "chat",
          isTyping: false,
          isLoadingHistory: false,
        });
      } else {
        set({ isLoadingHistory: false });
      }
    } catch {
      set({ isLoadingHistory: false });
    }
  },

  deleteThread: async (threadId) => {
    try {
      const res = await deleteAdminAssistantThreadAction({ threadId });
      if (!res.success) return;
      set((state) => ({
        threads: state.threads.filter((t) => t.id !== threadId),
        ...(state.threadId === threadId ? { threadId: null, messages: [], interactionId: null } : {}),
      }));
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    }
  },

  clearHistory: async () => {
    try {
      const res = await clearAdminAssistantHistoryAction();
      if (!res.success) return;
      activeRequestId += 1;
      set({
        threads: [],
        threadId: null,
        messages: [],
        interactionId: null,
        isTyping: false,
      });
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    }
  },

  send: async (content, locale, fallbackError) => {
    const requestId = ++activeRequestId;
    const { threadId, interactionId } = get();

    set((state) => ({
      view: "chat",
      messages: [...state.messages, { id: crypto.randomUUID(), role: "user", content }],
      isTyping: true,
    }));

    try {
      const res = await sendAdminAssistantAction({
        message: content,
        locale,
        threadId,
        previousInteractionId: interactionId,
      });

      if (requestId !== activeRequestId) return;

      if (res.success) {
        set((state) => {
          const nextThread: AssistantThreadSummary | null = res.data.threadId
            ? {
                id: res.data.threadId,
                title: res.data.title,
                updatedAt: res.data.updatedAt,
                messageCount: state.messages.length + 1,
              }
            : null;
          const otherThreads = nextThread ? state.threads.filter((t) => t.id !== nextThread.id) : state.threads;
          return {
            threadId: res.data.threadId ?? state.threadId,
            messages: [...state.messages, { id: crypto.randomUUID(), role: "assistant", content: res.data.reply }],
            interactionId: res.data.interactionId ?? state.interactionId,
            threads: nextThread ? [nextThread, ...otherThreads].slice(0, 30) : state.threads,
            isTyping: false,
          };
        });
        return;
      }

      set((state) => ({
        messages: [...state.messages, { id: crypto.randomUUID(), role: "assistant", content: fallbackError }],
        isTyping: false,
      }));
    } catch {
      if (requestId !== activeRequestId) return;
      set((state) => ({
        messages: [...state.messages, { id: crypto.randomUUID(), role: "assistant", content: fallbackError }],
        isTyping: false,
      }));
    }
  },

  reset: () => {
    activeRequestId += 1;
    set({ threadId: null, messages: [], interactionId: null, view: "chat", isTyping: false });
  },
}));

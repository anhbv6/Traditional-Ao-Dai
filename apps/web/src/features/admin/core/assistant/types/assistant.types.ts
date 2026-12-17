/** Văn bản hai ngôn ngữ cho gợi ý bấm nhanh */
export interface LocalizedText {
  vi: string;
  en: string;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface AssistantThreadSummary {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

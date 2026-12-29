/** 4 mã chủ đề mặc định của hệ thống — chủ đề thực tế hiển thị lấy động từ API CMS */
export const FAQ_TOPICS = ["sizing", "shipping", "materials", "refunds"] as const;

export type FaqTopicId = (typeof FAQ_TOPICS)[number] | (string & {});
export type CategoryId = "all" | FaqTopicId;
export type FaqId = string;

export interface PublicFaqTopic {
  code: FaqTopicId;
  label: string;
}

export interface FaqItem {
  id: FaqId;
  category: FaqTopicId;
  question: string;
  answer: string;
  isFeatured?: boolean;
}

export interface PublicFaqsData {
  topics: PublicFaqTopic[];
  items: FaqItem[];
}

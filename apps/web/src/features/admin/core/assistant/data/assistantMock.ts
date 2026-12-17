/**
 * Câu hỏi gợi ý bấm nhanh cho Trợ lý AI khu quản trị — tách theo vai trò:
 * - ADMIN (Mức 2): có thêm gợi ý tra cứu số liệu thật (doanh thu, tồn kho, xưởng may).
 * - STAFF (Mức 1): chỉ gợi ý soạn thảo nội dung & tư vấn nghiệp vụ.
 */
import { type LocalizedText } from "../types/assistant.types";

/** Gợi ý nhanh cho Quản trị viên (Mức 2 — có đọc DB thật) */
export const ADMIN_ASSISTANT_SUGGESTIONS: LocalizedText[] = [
  { vi: "Tóm tắt doanh thu hôm nay", en: "Summarise today's revenue" },
  { vi: "Sản phẩm và vải nào sắp hết?", en: "Which SKUs and fabrics are running low?" },
  { vi: "Xưởng đang may bao nhiêu đơn?", en: "How many orders are in the workshop?" },
  { vi: "Viết mô tả cho áo dài lụa", en: "Write a description for a silk ao dai" },
];

/** Gợi ý nhanh cho Nhân viên (Mức 1 — soạn thảo & nghiệp vụ, không truy cập DB) */
export const STAFF_ASSISTANT_SUGGESTIONS: LocalizedText[] = [
  { vi: "Viết mô tả cho áo dài lụa tơ tằm", en: "Write a description for a mulberry silk ao dai" },
  { vi: "Soạn tin nhắn hẹn khách đến thử áo", en: "Draft a fitting appointment message" },
  { vi: "Hướng dẫn bảo quản áo dài lụa & gấm", en: "Care guide for silk and brocade ao dai" },
  { vi: "Gợi ý bài viết ngắn về mùa thu Tây Bắc", en: "Suggest a short post about Northwest autumn" },
];

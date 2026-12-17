import { ContactIntro } from './ContactIntro';
import { ContactMessage } from './ContactMessage';
import { ContactVisit } from './ContactVisit';
import { ContactFaq } from './ContactFaq';
import { getStorefrontSettings } from '@/lib/storefront-settings.server';

/**
 * Trang Liên hệ — cùng ngôn ngữ thiết kế với trang Câu chuyện (tiêu đề căn trái, vạch kẻ mảnh,
 * góc vuông, dải đỏ thẫm) nhưng ưu tiên hành động:
 * Kênh liên hệ nhanh → Gửi lời nhắn (kèm các bước sau khi gửi) → Câu hỏi thường gặp → Ghé showroom (bản đồ cuối trang).
 */
export async function ContactExperience() {
  const settings = await getStorefrontSettings();
  return (
    <>
      <ContactIntro brand={settings?.brand} social={settings?.social} />
      <ContactMessage />
      <ContactFaq />
      <ContactVisit brand={settings?.brand} />
    </>
  );
}

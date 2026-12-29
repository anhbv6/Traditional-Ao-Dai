import { getLocale } from 'next-intl/server';
import { LOCALES, type Locale } from '@repo/shared';
import { fetchPublicFaqs } from '@/features/faqs';
import { getStorefrontSettings } from '@/lib/storefront-settings.server';
import { ContactIntro } from './ContactIntro';
import { ContactMessage } from './ContactMessage';
import { ContactVisit } from './ContactVisit';
import { ContactFaq } from './ContactFaq';

const toLocale = (value: string): Locale => ((LOCALES as readonly string[]).includes(value) ? (value as Locale) : 'vi');

/**
 * Trang Liên hệ — ưu tiên hành động:
 * Kênh liên hệ nhanh → Gửi lời nhắn (kèm các bước sau khi gửi) → Câu hỏi thường gặp (API thật từ Admin CMS) → Ghé showroom.
 */
export async function ContactExperience() {
  const locale = await getLocale();
  const [settings, faqsData] = await Promise.all([
    getStorefrontSettings(),
    fetchPublicFaqs(toLocale(locale)),
  ]);
  const allFaqs = faqsData?.items ?? [];
  const featuredFaqs = allFaqs.filter((item) => item.isFeatured);
  const topFaqs = (featuredFaqs.length > 0 ? featuredFaqs : allFaqs).slice(0, 4);

  return (
    <>
      <ContactIntro brand={settings?.brand} social={settings?.social} />
      <ContactMessage />
      <ContactFaq items={topFaqs} />
      <ContactVisit brand={settings?.brand} />
    </>
  );
}

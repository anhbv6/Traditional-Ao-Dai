import { useTranslations } from 'next-intl';
import { Mail, Phone } from 'lucide-react';
import { type SiteBrandSettings, type SiteSocialSettings } from '@repo/shared/storefront-settings';
import { ZaloIcon } from '@/components/layout/footer/ZaloIcon';
import { Container } from '@/components/layout/Container';
import { PageIntro } from '@/components/shared/PageIntro';
import { Reveal } from '@/components/shared/Reveal';
import { ContactInfoItem } from './ContactInfoItem';

/**
 * Mở đầu trang Liên hệ: tiêu đề biên tập gọn + dải kênh liên hệ trực tiếp lấy hoàn toàn từ Admin SiteSettings.
 * Chỉ hiển thị kênh đã cấu hình; nếu chưa có kênh nào sẽ hiện dòng thông báo gọn.
 */
export function ContactIntro({ brand, social }: { brand?: SiteBrandSettings; social?: SiteSocialSettings }) {
  const t = useTranslations('ContactPage.intro');
  const primaryLocation = brand?.locations.find((item) => item.isPrimary) ?? brand?.locations[0];
  const phone = (primaryLocation?.hotline || brand?.hotline || '').trim();
  const zalo = (social?.zaloUrl || '').trim();
  const email = (brand?.supportEmail || '').trim();

  const channelCount = [phone, zalo, email].filter(Boolean).length;
  const gridClass =
    channelCount >= 3 ? 'sm:grid-cols-3' : channelCount === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1';

  return (
    <Container as="section" spacing="none" className="pt-5 pb-(--section-y) sm:pt-7">
      <PageIntro eyebrow={t('eyebrow')} title={t('title')} subtitle={t('subtitle')} />

      <Reveal delay={0.12}>
        {channelCount > 0 ? (
          <dl
            className={`mt-7 grid divide-y divide-[var(--border)] border-y border-[var(--text-main)]/80 sm:mt-10 sm:divide-x sm:divide-y-0 ${gridClass}`}
          >
            {phone ? (
              <ContactInfoItem
                icon={Phone}
                label={t('phone.label')}
                value={phone}
                note={t('phone.note')}
                href={`tel:${phone.replace(/[^\d+]/g, '')}`}
              />
            ) : null}
            {zalo ? (
              <ContactInfoItem
                icon={ZaloIcon}
                iconSize={24}
                label={t('zalo.label')}
                value={t('zalo.value')}
                note={t('zalo.note')}
                href={zalo}
                external
              />
            ) : null}
            {email ? (
              <ContactInfoItem
                icon={Mail}
                label={t('email.label')}
                value={email}
                note={t('email.note')}
                href={`mailto:${email}`}
              />
            ) : null}
          </dl>
        ) : (
          <p className="mt-7 border-y border-[var(--border)] py-5 text-sm leading-6 text-[var(--text-light)] sm:mt-10">
            {t('empty')}
          </p>
        )}
      </Reveal>
    </Container>
  );
}

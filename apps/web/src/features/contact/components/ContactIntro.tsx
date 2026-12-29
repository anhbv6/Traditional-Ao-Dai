import { useTranslations } from 'next-intl';
import { Mail, Phone } from 'lucide-react';
import { type SiteBrandSettings, type SiteSocialSettings } from '@repo/shared/storefront-settings';
import { ZaloIcon } from '@/components/layout/footer/ZaloIcon';
import { Container } from '@/components/layout/Container';
import { PageIntro } from '@/components/shared/PageIntro';
import { Reveal } from '@/components/shared/Reveal';
import { CONTACT_CHANNELS } from '../constants/contactInfo';
import { ContactInfoItem } from './ContactInfoItem';

/**
 * Mở đầu trang: tiêu đề căn trái kiểu biên tập (đồng bộ trang Câu chuyện),
 * ngay dưới là dải 3 kênh liên hệ nhanh — khách cần gọi ngay thì không phải cuộn tìm.
 */
export function ContactIntro({ brand, social }: { brand?: SiteBrandSettings; social?: SiteSocialSettings }) {
  const t = useTranslations('ContactPage.intro');
  const phone = brand?.hotline || t('phone.value');
  const email = brand?.supportEmail || t('email.value');
  const zalo = social ? social.zaloUrl : CONTACT_CHANNELS.zaloHref;

  return (
    <Container as="section" spacing="none" className="pt-5 pb-(--section-y) sm:pt-7">
      <PageIntro eyebrow={t('eyebrow')} title={t('title')} subtitle={t('subtitle')} />

      <Reveal delay={0.12}>
        <dl className={`mt-7 grid divide-y divide-[var(--border)] border-y border-[var(--text-main)]/80 sm:mt-10 sm:divide-x sm:divide-y-0 ${zalo ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <ContactInfoItem icon={Phone} label={t('phone.label')} value={phone} note={t('phone.note')} href={`tel:${phone.replace(/[^\d+]/g, '')}`} />
          {zalo && <ContactInfoItem icon={ZaloIcon} iconSize={26} pulseDelay={0.9} label={t('zalo.label')} value={social ? 'Zalo OA' : t('zalo.value')} note={t('zalo.note')} href={zalo} external />}
          <ContactInfoItem icon={Mail} pulseDelay={1.8} label={t('email.label')} value={email} note={t('email.note')} href={`mailto:${email}`} />
        </dl>
      </Reveal>
    </Container>
  );
}

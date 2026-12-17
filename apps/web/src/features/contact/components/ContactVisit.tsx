import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight } from 'lucide-react';
import { formatLocationAddress, localizedSetting, type SiteBrandSettings } from '@repo/shared/storefront-settings';
import { Container } from '@/components/layout/Container';
import { Reveal } from '@/components/shared/Reveal';
import { SectionIntro } from '@/components/shared/SectionIntro';
import { CONTACT_MAP } from '../constants/contactInfo';

/**
 * Dải nền đỏ thẫm (cùng tông với hero/CTA trang Câu chuyện): bản đồ một bên,
 * địa chỉ + giờ mở cửa + chỉ đường một bên — phần dành cho khách muốn ghé thử đồ.
 */
export function ContactVisit({ brand }: { brand?: SiteBrandSettings }) {
  const t = useTranslations('ContactPage.visit');
  const locale = useLocale();
  const primary = brand?.locations.find((location) => location.isPrimary);
  const primaryName = primary && localizedSetting(primary.nameVi, primary.nameEn, locale);
  const address = brand && localizedSetting(brand.addressVi, brand.addressEn, locale);
  const hours = brand && localizedSetting(brand.workingHoursVi, brand.workingHoursEn, locale);
  const embedSrc = address ? `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed` : CONTACT_MAP.embedSrc;
  const directions = brand?.googleMapsUrl || (address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : CONTACT_MAP.directionsHref);
  const otherLocations = brand?.locations.filter((location) => !location.isPrimary) ?? [];

  return (
    <section className="bg-[var(--bg-wine)] text-white">
      <div className="mx-auto grid w-full max-w-(--page-max-width) lg:grid-cols-2">
        <div className="relative min-h-[280px] sm:min-h-[380px]">
          <iframe
            title={t('mapTitle')}
            src={embedSrc}
            className="absolute inset-0 h-full w-full grayscale-[0.35]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>

        <Reveal className="flex flex-col justify-center px-5 py-14 sm:px-10 sm:py-16 xl:px-16 2xl:px-20 2xl:py-20">
          <SectionIntro tone="onDark" eyebrow={t('eyebrow')} title={t('title')} />

          {/* Laptop nhỏ: nửa màn hình hẹp nên xếp dọc địa chỉ / giờ mở cửa */}
          <dl className="mt-8 grid gap-6 border-l border-[var(--accent-color)]/60 pl-5 sm:mt-10 sm:grid-cols-[1.4fr_1fr] sm:gap-10 sm:pl-6 lg:grid-cols-1 lg:gap-6 xl:grid-cols-[1.4fr_1fr] xl:gap-10">
            <div>
              <dt className="text-[11px] uppercase tracking-[2.5px] text-white/55">{t('addressLabel')}</dt>
              <dd className="mt-2 text-[15px] leading-7 text-white/90">
                {primaryName && <span className="block font-medium">{primaryName}</span>}
                {address || t('address')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-[2.5px] text-white/55">{t('hoursLabel')}</dt>
              <dd className="mt-2 text-[15px] leading-7 text-white/90">
                {hours || t('hours')}
                {!hours && <span className="block text-white/60">{t('days')}</span>}
              </dd>
            </div>
          </dl>

          {primary?.hotline && (
            <a className="mt-4 w-fit text-sm underline underline-offset-4" href={`tel:${primary.hotline.replace(/[^\d+]/g, '')}`}>
              {primary.hotline}
            </a>
          )}

          <p className="mt-8 max-w-md text-sm leading-6 text-white/65 sm:mt-10">{t('note')}</p>

          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className="group mt-6 inline-flex min-h-12 w-fit items-center gap-4 border-b border-white/40 pb-2 text-xs font-semibold uppercase tracking-[2.5px] text-white transition-colors duration-300 hover:border-[var(--accent-on-primary)] hover:text-[var(--accent-on-primary)] sm:mt-8"
          >
            {t('directions')}
            <ArrowUpRight size={16} strokeWidth={1.4} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </Reveal>
      </div>
      {otherLocations.length > 0 && (
        <Container as="ul" spacing="none" className="grid gap-6 border-t border-white/20 py-8 sm:grid-cols-2 lg:grid-cols-3">
          {otherLocations.map((location) => {
            const name = localizedSetting(location.nameVi, location.nameEn, locale);
            const locationAddress = formatLocationAddress(location, locale === 'en' ? 'en' : 'vi');
            const locationHours = localizedSetting(location.workingHoursVi, location.workingHoursEn, locale);
            const locationMap = location.googleMapsUrl || (locationAddress && `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationAddress)}`);
            return (
              <li key={location.id} className="space-y-2 text-sm text-white/90">
                {name && <h3 className="font-semibold text-white">{name}</h3>}
                {locationAddress && <p>{locationAddress}</p>}
                {locationHours && <p>{locationHours}</p>}
                {location.hotline && <a className="block" href={`tel:${location.hotline.replace(/[^\d+]/g, '')}`}>{location.hotline}</a>}
                {locationMap && <a className="inline-block underline underline-offset-4" href={locationMap} target="_blank" rel="noreferrer">{t('directions')}</a>}
              </li>
            );
          })}
        </Container>
      )}
    </section>
  );
}

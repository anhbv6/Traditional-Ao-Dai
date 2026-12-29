import {
  ChevronDown,
  Clock3,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';

import { getLocale, getTranslations } from 'next-intl/server';
import { type CatalogFilterCategory } from '@repo/shared/catalog';
import { formatLocationAddress, localizedSetting } from '@repo/shared/storefront-settings';
import { fetchPublicProductFilters } from '@/features/products';
import { NewsletterForm } from '@/features/newsletter';
import { Link } from '@/i18n/routing';
import { getStorefrontPublicConfig } from '@/lib/storefront-settings.server';
import { Logo } from '../header/Logo';
import { Show } from '../Show';
import { QRBank } from './QRBank';
import { SocialLinks } from './SocialLinks';

type FooterLink = {
  label: string;
  href: string;
};

type FooterColumn = {
  title: string;
  links: FooterLink[];
  emptyText?: string;
};

const MAX_FOOTER_CATEGORIES = 6;

function FooterLinkList({ links, emptyText }: { links: FooterLink[]; emptyText?: string }) {
  if (links.length === 0) {
    return emptyText ? <p className="text-sm leading-6 text-muted-foreground">{emptyText}</p> : null;
  }

  return (
    <ul className="grid gap-2.5">
      {links.map((link) => (
        <li key={`${link.href}-${link.label}`}>
          <Link
            href={link.href}
            className="text-sm leading-6 text-muted-foreground transition-colors hover:text-primary-ink"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Lấy tối đa 6 danh mục thật từ Admin (ưu tiên danh mục con có sản phẩm, rồi đến danh mục gốc) */
function buildCategoryLinks(categories: CatalogFilterCategory[], locale: string): FooterLink[] {
  const pickName = (name: { vi: string; en: string }) =>
    locale === 'en' ? name.en || name.vi : name.vi || name.en;

  const links: FooterLink[] = [];
  const seen = new Set<string>();

  for (const parent of categories) {
    for (const child of parent.children) {
      if (links.length >= MAX_FOOTER_CATEGORIES) return links;
      if (seen.has(child.slug)) continue;
      seen.add(child.slug);
      links.push({
        label: pickName(child.name),
        href: `/products?category=${encodeURIComponent(child.slug)}`,
      });
    }
  }

  for (const parent of categories) {
    if (links.length >= MAX_FOOTER_CATEGORIES) return links;
    if (seen.has(parent.slug)) continue;
    seen.add(parent.slug);
    links.push({
      label: pickName(parent.name),
      href: `/products?category=${encodeURIComponent(parent.slug)}`,
    });
  }

  return links;
}

export async function Footer() {
  const [t, locale, { site: settings, shippingPayment }, productFilters] = await Promise.all([
    getTranslations('Footer'),
    getLocale(),
    getStorefrontPublicConfig(),
    fetchPublicProductFilters({ includeEmpty: false }).catch(() => null),
  ]);

  const brand = settings?.brand;
  const brandName = (brand && localizedSetting(brand.nameVi, brand.nameEn, locale)) || 'Thiên Canh';
  const tagline = brand ? localizedSetting(brand.taglineVi, brand.taglineEn, locale) : '';
  const summary = brand ? localizedSetting(brand.footerSummaryVi, brand.footerSummaryEn, locale) : '';

  const primaryLocation = brand?.locations.find((item) => item.isPrimary) ?? brand?.locations[0];
  const address = brand
    ? (primaryLocation ? formatLocationAddress(primaryLocation, locale === 'en' ? 'en' : 'vi') : '') ||
      localizedSetting(brand.addressVi, brand.addressEn, locale)
    : '';
  const hotline = brand ? primaryLocation?.hotline || brand.hotline : '';
  const email = brand ? brand.supportEmail : '';
  const hours = brand
    ? (primaryLocation && localizedSetting(primaryLocation.workingHoursVi, primaryLocation.workingHoursEn, locale)) ||
      localizedSetting(brand.workingHoursVi, brand.workingHoursEn, locale)
    : '';
  const mapsUrl =
    primaryLocation?.googleMapsUrl ||
    brand?.googleMapsUrl ||
    (address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '');
  const hasContactInfo = Boolean(address || hotline || email || hours || brand?.taxCode);

  const dynamicCategoryLinks = productFilters ? buildCategoryLinks(productFilters.categories, locale) : [];

  const columns: FooterColumn[] = [
    {
      title: t('customerCare.title'),
      links: [
        { label: t('customerCare.faqs'), href: '/faqs' },
        { label: t('customerCare.returnPolicy'), href: '/alterations-returns' },
        { label: t('customerCare.customFit'), href: '/custom' },
        { label: t('customerCare.fabrics'), href: '/fabrics' },
        { label: t('customerCare.trackOrder'), href: '/track-order' },
      ],
    },
    {
      title: t('company.title'),
      links: [
        { label: t('company.story'), href: '/about' },
        { label: t('company.news'), href: '/news' },
        { label: t('company.contact'), href: '/contact' },
        { label: t('legal.privacy'), href: '/terms#privacy' },
        { label: t('legal.terms'), href: '/terms' },
      ],
    },
    {
      title: t('quickLinks.title'),
      links: dynamicCategoryLinks,
      emptyText: t('quickLinks.empty'),
    },
  ];

  const bank = shippingPayment?.payment.bank ?? null;
  const social = settings?.social;
  const hasSocialLinks = Boolean(
    social &&
      (social.facebookUrl ||
        social.tiktokUrl ||
        social.instagramUrl ||
        social.zaloUrl ||
        social.youtubeUrl ||
        social.messengerUrl),
  );
  const showRightRail = Boolean(bank) || hasSocialLinks;

  return (
    <footer className="mt-auto border-t border-accent/30 bg-background">
      {/* Newsletter / VIP Club: chỉ ở trang chủ và chỉ cho khách chưa đăng nhập.
          Cùng ngôn ngữ với khối May đo: nền đỏ đô, góc vuông, ô nhập viền trắng mờ, nút ON_PRIMARY_COLORS. */}
      <Show when={{ auth: 'guest', path: '/' }}>
        <section className="bg-[var(--primary-color)] text-white">
          <div className="mx-auto grid w-full max-w-[1440px] gap-8 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:px-10 xl:px-16">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[3px] text-[var(--accent-on-primary)]">
                {t('newsletter.eyebrow')}
              </p>
              <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-playfair)] text-2xl font-semibold leading-tight text-white sm:text-3xl">
                {t('newsletter.title')}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-white/75">
                {t('newsletter.description')}
              </p>
            </div>

            <NewsletterForm />
          </div>
        </section>
      </Show>

      <section
        className={`mx-auto grid w-full gap-8 px-5 py-10 sm:px-8 lg:px-12 lg:py-12 ${
          showRightRail ? 'lg:grid-cols-[1fr_1.7fr_0.3fr]' : 'lg:grid-cols-[1fr_1.7fr]'
        }`}
      >
        <div className="max-w-md">
          <Logo textLogo />
          {tagline ? (
            <p className="mt-4 font-[family-name:var(--font-dancing)] text-2xl leading-snug text-primary-ink">
              {tagline}
            </p>
          ) : null}
          {summary ? (
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{summary}</p>
          ) : null}
          {hasContactInfo ? (
            <div className="mt-5 grid gap-3 text-sm leading-6 text-muted-foreground">
              {address ? (
                mapsUrl ? (
                  <a
                    className="flex gap-3 transition-colors hover:text-primary-ink"
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MapPin className="mt-1 h-4 w-4 min-w-4 text-primary-ink" strokeWidth={1.7} />
                    <span>{address}</span>
                  </a>
                ) : (
                  <p className="flex gap-3">
                    <MapPin className="mt-1 h-4 w-4 min-w-4 text-primary-ink" strokeWidth={1.7} />
                    <span>{address}</span>
                  </p>
                )
              ) : null}
              {hotline ? (
                <a
                  className="flex items-center gap-3 transition-colors hover:text-primary-ink"
                  href={`tel:${hotline.replace(/[^\d+]/g, '')}`}
                >
                  <Phone className="h-4 w-4 min-w-4 text-primary-ink" strokeWidth={1.7} />
                  <span>{hotline}</span>
                </a>
              ) : null}
              {email ? (
                <a
                  className="flex items-center gap-3 transition-colors hover:text-primary-ink"
                  href={`mailto:${email}`}
                >
                  <Mail className="h-4 w-4 min-w-4 text-primary-ink" strokeWidth={1.7} />
                  <span>{email}</span>
                </a>
              ) : null}
              {hours ? (
                <p className="flex items-center gap-3">
                  <Clock3 className="h-4 w-4 min-w-4 text-primary-ink" strokeWidth={1.7} />
                  <span>{hours}</span>
                </p>
              ) : null}
              {brand?.taxCode ? <p>{t('brand.taxCode', { code: brand.taxCode })}</p> : null}
            </div>
          ) : (
            <p className="mt-5 text-sm leading-6 text-muted-foreground">{t('brand.emptyContact')}</p>
          )}
        </div>

        <div>
          <div className="hidden grid-cols-3 gap-7 md:grid">
            {columns.map((column) => (
              <div key={column.title}>
                <h3 className="mb-4 font-[family-name:var(--font-lora)] text-sm font-semibold uppercase tracking-[1.5px] text-primary-ink">
                  {column.title}
                </h3>
                <FooterLinkList links={column.links} emptyText={column.emptyText} />
              </div>
            ))}
          </div>

          <div className="grid gap-2 md:hidden">
            {columns.map((column, index) => (
              <details
                key={column.title}
                className="group border-b border-accent/35 py-2 last:border-b-0"
                open={index === 0}
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold uppercase tracking-[1.5px] text-primary-ink marker:hidden">
                  {column.title}
                  <ChevronDown
                    className="h-4 w-4 transition-transform group-open:rotate-180"
                    strokeWidth={1.8}
                  />
                </summary>
                <div className="pb-4 pt-2">
                  <FooterLinkList links={column.links} emptyText={column.emptyText} />
                </div>
              </details>
            ))}
          </div>
        </div>

        {showRightRail ? (
          <div className="flex w-full flex-col items-center lg:items-start">
            {bank ? (
              <QRBank
                bankName={bank.bankName}
                accountNumber={bank.accountNumber}
                accountHolder={bank.accountName}
                qrUrl={bank.qrUrl}
              />
            ) : null}
            <SocialLinks socialLabel={t('brand.socialLabel')} social={social} />
          </div>
        ) : null}
      </section>

      <section className="mx-auto flex w-full flex-col gap-3 border-y border-accent/30 bg-secondary px-4 py-4 text-xs text-muted-foreground sm:px-8 md:flex-row md:items-center md:justify-center lg:px-12">
        <p>{t('legal.copyright', { year: new Date().getFullYear(), brand: brandName })}</p>
      </section>
    </footer>
  );
}

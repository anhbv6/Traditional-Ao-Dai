"use client";

import { useLocale } from "next-intl";
import { localizedSetting } from "@repo/shared/storefront-settings";
import { useActiveStorefrontSeason } from "@/hooks/useActiveStorefrontSeason";
import { useStorefrontSettings } from "@/components/providers/SiteBrandContext";
import { Link } from "@/i18n/routing";

function Banner({ text, href, badge }: { text: string; href: string; badge?: string }) {
  if (!text && !badge) return null;
  const content = (
    <>
      {badge && badge !== text && <strong className="me-2">{badge}</strong>}
      {text}
    </>
  );

  return (
    <p className="bg-primary px-4 py-1.5 text-center text-xs leading-relaxed text-primary-foreground sm:text-sm">
      {href.startsWith("/") ? (
        <Link href={href} className="underline underline-offset-2">
          {content}
        </Link>
      ) : href ? (
        <a href={href} className="underline underline-offset-2">
          {content}
        </a>
      ) : (
        content
      )}
    </p>
  );
}

export function StorefrontBanners() {
  const locale = useLocale();
  const theme = useStorefrontSettings()?.theme;
  const season = useActiveStorefrontSeason();
  if (!theme) return null;
  const event = theme.seasonEvent?.kind === season ? theme.seasonEvent : null;

  return (
    <>
      {theme.announcementEnabled && (
        <Banner
          text={localizedSetting(theme.announcementVi, theme.announcementEn, locale)}
          href={theme.announcementLink}
        />
      )}
      {event && (
        <Banner
          text={localizedSetting(event.bannerVi, event.bannerEn, locale)}
          badge={localizedSetting(event.badgeVi, event.badgeEn, locale)}
          href={event.bannerLink}
        />
      )}
    </>
  );
}

import { FaFacebook, FaFacebookMessenger, FaTiktok, FaInstagram, FaXTwitter, FaYoutube } from 'react-icons/fa6';
import { type SiteSocialSettings } from '@repo/shared/storefront-settings';
import { ZaloIcon } from './ZaloIcon';

type SocialLinksProps = {
  socialLabel: string;
  social?: SiteSocialSettings;
};

export function SocialLinks({ socialLabel, social }: SocialLinksProps) {
  const socialItems = (social ? [
    { label: 'Facebook', href: social.facebookUrl, icon: FaFacebook },
    { label: 'TikTok', href: social.tiktokUrl, icon: FaTiktok },
    { label: 'Instagram', href: social.instagramUrl, icon: FaInstagram },
    { label: 'Zalo OA', href: social.zaloUrl, icon: ZaloIcon },
    { label: 'YouTube', href: social.youtubeUrl, icon: FaYoutube },
    { label: 'Messenger', href: social.messengerUrl, icon: FaFacebookMessenger },
  ] : [
    { label: 'Facebook', href: 'https://www.facebook.com/', icon: FaFacebook },
    { label: 'TikTok', href: 'https://www.tiktok.com/', icon: FaTiktok },
    { label: 'Instagram', href: 'https://www.instagram.com/', icon: FaInstagram },
    { label: 'Zalo OA', href: 'https://zalo.me/', icon: ZaloIcon },
    { label: 'X (Twitter)', href: 'https://x.com/', icon: FaXTwitter },
  ]).filter(({ href }) => Boolean(href));
  if (socialItems.length === 0) return null;

  return (
    <div
      className="mt-2 flex w-full max-w-[180px] flex-wrap justify-center gap-4 lg:self-center"
      aria-label={socialLabel}
    >
      {socialItems.map(({ label, href, icon: Icon }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={label}
          title={label}
          className="grid place-items-center rounded-md text-primary-ink transition-colors hover:opacity-70"
        >
          <Icon size={17} strokeWidth={1.7} />
        </a>
      ))}
    </div>
  );
}

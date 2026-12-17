'use client';

import { useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Flower2,
  Gift,
  Heart,
  LayoutDashboard,
  Leaf,
  LogOut,
  Package,
  Palette,
  Snowflake,
  Sparkles,
  Sun,
  SunMoon,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { LogoutDialog, useAuthStore } from '@/features/auth';
import { executeAdminLogout } from '@/features/admin/core/auth';
import { useAdminSession, useAdminSessionCache } from '@/features/admin/core/session';
import { useNotifications } from '@/features/notifications';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { AnimatedThemeToggler } from '@/components/effects/AnimatedThemeToggler';
import { ActionButton } from '@/components/shared/ActionButton';
import { ActionLink } from '@/components/shared/ActionLink';
import { AppPopover, AppPopoverTitle } from '@/components/shared/AppPopover';
import { useStorefrontSettings } from '@/components/providers/SiteBrandContext';
import { applySeasonPalette, readActiveSeason, type SeasonPaletteKey } from '@/lib/season-theme';
import { cn } from '@/lib/utils';

const SEASON_PALETTE_OPTIONS: ReadonlyArray<{
  key: SeasonPaletteKey;
  icon: LucideIcon;
  swatches: readonly [string, string, string];
}> = [
  { key: 'DEFAULT', icon: Palette, swatches: ['#FAF7F5', '#800020', '#E2A79E'] },
  { key: 'SPRING', icon: Flower2, swatches: ['#FCF9F8', '#9E3B52', '#DFA1A8'] },
  { key: 'TET', icon: Sparkles, swatches: ['#FFFBF4', '#C8102E', '#E2AE3B'] },
  { key: 'SUMMER', icon: Sun, swatches: ['#FCFBF8', '#AD5314', '#E0A84B'] },
  { key: 'AUTUMN', icon: Leaf, swatches: ['#FAF5EE', '#9A3412', '#D9A066'] },
  { key: 'WINTER', icon: Snowflake, swatches: ['#FAF9F6', '#25344F', '#C8B08A'] },
  { key: 'CHRISTMAS', icon: Gift, swatches: ['#F2F7F4', '#C41E3A', '#165B40'] },
];

type UserMenuProps = {
  loginLabel?: string;
  profileLabel?: string;
  ordersLabel?: string;
  logoutLabel?: string;
  userName?: string;
};

type MenuLink = {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  active: boolean;
  /** Số hiển thị cuối dòng (VD thông báo chưa đọc) */
  count?: number;
};

function getUserInitials(name?: string) {
  if (!name?.trim()) return null;

  const [firstWord, secondWord] = name.trim().split(/\s+/);
  return `${firstWord?.[0] || ''}${secondWord?.[0] || ''}`.toUpperCase();
}

/**
 * Menu tài khoản ở header — AppPopover chung (cùng khung với giỏ mini), CHỈ mở khi bấm vào avatar.
 * Gồm: thẻ người dùng · lối tắt (Tài khoản / Đơn hàng / Thông báo / Yêu thích) · Đăng xuất (hoặc Về trang quản trị).
 */
export function UserMenu({
  loginLabel = 'Login',
  profileLabel = 'Profile',
  ordersLabel = 'Orders',
  logoutLabel = 'Logout',
  userName: initialUserName,
}: UserMenuProps) {
  const theme = useStorefrontSettings()?.theme;
  const { isAuthenticated, user: customer } = useAuthStore();
  // Storefront hiển thị phiên khách hàng; nếu chỉ có phiên quản trị thì hiển thị tài khoản quản trị
  const { user: adminUser, isAdminOrStaff: isAdmin } = useAdminSession();
  const adminSessionCache = useAdminSessionCache();
  const user = customer ?? adminUser;
  const userName = initialUserName || user?.name || user?.email || (isAuthenticated ? 'Account' : undefined);
  const avatarUrl = user?.avatarUrl || undefined;
  const avatarLabel = userName || profileLabel;
  const avatarFallback = getUserInitials(user?.name || user?.email || userName);
  const [isOpen, setIsOpen] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [activeSeason, setActiveSeason] = useState<SeasonPaletteKey>(readActiveSeason);
  const logoutAdminToo = async () => {
    if (isAdmin) {
      await executeAdminLogout();
      adminSessionCache.clear();
    }
  };
  const { unreadCount } = useNotifications();
  const tCommon = useTranslations('Common');
  const pathname = usePathname();

  if (!userName) {
    return (
      /* Nút chung ActionLink (variant confirm) — đồng bộ hiệu ứng / kích thước với các CTA khác của storefront */
      <ActionLink href="/login" variant="confirm" size="md" className="ml-3 hidden min-w-[130px] sm:inline-flex">
        {loginLabel}
      </ActionLink>
    );
  }

  const close = () => setIsOpen(false);

  const links: MenuLink[] = [
    { key: 'profile', label: profileLabel, href: '/profile', icon: UserRound, active: pathname === '/profile' },
    { key: 'orders', label: ordersLabel, href: '/my-orders', icon: Package, active: pathname.startsWith('/my-orders') },
    // Thông báo chỉ dành cho khách hàng (phiên quản trị không có)
    ...(isAuthenticated
      ? [{ key: 'notifications', label: tCommon('notifications'), href: '/notifications', icon: Bell, active: pathname === '/notifications', count: unreadCount }]
      : []),
    { key: 'wishlist', label: tCommon('wishlist'), href: '/wishlist', icon: Heart, active: pathname === '/wishlist' },
  ];

  return (
    <>
      <AppPopover
        open={isOpen}
        onOpenChange={(next) => {
          if (next) setActiveSeason(readActiveSeason());
          setIsOpen(next);
        }}
        width={280}
        showArrow={false}
        trigger={
          <button
            type="button"
            className="hidden h-11 w-11 cursor-pointer place-items-center rounded-full text-primary-ink outline-none transition-opacity hover:opacity-75 focus-visible:ring-2 focus-visible:ring-[var(--primary-color)]/40 data-[popup-open]:ring-2 data-[popup-open]:ring-[var(--primary-color)]/40 sm:grid"
            aria-label={profileLabel}
          >
            <Avatar size="lg" className="border border-[var(--border)] shadow-sm">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={avatarLabel} className="object-cover" />}
              <AvatarFallback className="bg-[var(--bg-main)] text-xs font-bold uppercase text-[var(--primary-ink)]">
                {avatarFallback || <UserRound size={18} strokeWidth={1.6} aria-hidden="true" />}
              </AvatarFallback>
            </Avatar>
          </button>
        }
        header={
          /* ---------- Thẻ người dùng ---------- */
          <div className="flex items-center gap-3 border-b border-[var(--border)] px-5 pb-4 pt-5">
            <Avatar size="lg" className="shrink-0 border border-[var(--border)]">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={avatarLabel} className="object-cover" />}
              <AvatarFallback className="bg-[var(--bg-main)] text-xs font-bold uppercase text-[var(--primary-ink)]">
                {avatarFallback || <UserRound size={18} strokeWidth={1.6} aria-hidden="true" />}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <AppPopoverTitle className="truncate font-[family-name:var(--font-playfair)] text-[16px] font-semibold text-[var(--primary-ink)]">
                {userName}
              </AppPopoverTitle>
              {user?.email && user.email !== userName ? (
                <p className="mt-0.5 truncate text-[11px] text-[var(--text-light)]">{user.email}</p>
              ) : null}
            </div>
          </div>
        }
      >
        {/* ---------- Lối tắt ---------- */}
        <nav aria-label={profileLabel} className="py-2">
          <ul>
            {links.map(({ key, label, href, icon: Icon, active, count }) => (
              <li key={key}>
                <Link
                  href={href}
                  onClick={close}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group flex items-center gap-3 px-5 py-2.5 text-[13px] outline-none transition-colors hover:bg-[var(--bg-main)] focus-visible:bg-[var(--bg-main)]',
                    active ? 'font-semibold text-[var(--primary-ink)]' : 'text-[var(--text-main)]',
                  )}
                >
                  <Icon size={16} strokeWidth={1.6} aria-hidden="true" className="text-[var(--primary-ink)]" />
                  <span className="flex-1">{label}</span>
                  {count ? (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--primary-color)] px-1.5 text-[10px] font-bold text-white [font-variant-numeric:lining-nums]">
                      {count > 99 ? '99+' : count}
                    </span>
                  ) : (
                    <ChevronRight
                      size={14}
                      aria-hidden="true"
                      className="text-[var(--text-light)] opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* ---------- Giao diện sáng / tối & thử bảng màu 4 mùa + lễ hội ---------- */}
        {(!theme || theme.allowDarkMode) && (
          <div className="border-t border-[var(--border)] py-2">
            <div className="flex items-center justify-between gap-3 px-5 py-2 text-[13px] text-[var(--text-main)]">
              <span className="flex items-center gap-3">
                <SunMoon size={16} strokeWidth={1.6} aria-hidden="true" className="text-[var(--primary-ink)]" />
                <span>{tCommon('themePreview.appearance')}</span>
              </span>
              <AnimatedThemeToggler
                variant="circle"
                aria-label={tCommon('themePreview.appearance')}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--border)] bg-[var(--bg-main)] text-[var(--primary-ink)] outline-none transition-colors hover:border-[var(--primary-color)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] [&_svg]:size-3.5"
              />
            </div>
          </div>
        )}

        {!theme && (
          <AppPopover
            openOnHover
            delay={60}
            closeDelay={180}
            side="left"
            align="center"
            sideOffset={8}
            width={248}
            showArrow={false}
            title={tCommon('themePreview.popoverTitle')}
            trigger={
              <button
                type="button"
                className="group flex w-full cursor-pointer items-center gap-3 px-5 py-2.5 text-left text-[13px] text-[var(--text-main)] outline-none transition-colors hover:bg-[var(--bg-main)] focus-visible:bg-[var(--bg-main)]"
              >
                <Palette size={16} strokeWidth={1.6} aria-hidden="true" className="text-[var(--primary-ink)]" />
                <span className="flex-1 truncate">{tCommon('themePreview.seasonPalette')}</span>
                <ChevronRight
                  size={14}
                  aria-hidden="true"
                  className="text-[var(--text-light)] transition-transform group-hover:translate-x-0.5"
                />
              </button>
            }
          >
            <ul className="py-1.5">
              {SEASON_PALETTE_OPTIONS.map(({ key, icon: Icon, swatches }) => {
                const selected = activeSeason === key;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => {
                        applySeasonPalette(key);
                        setActiveSeason(key);
                      }}
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-[13px] outline-none transition-colors hover:bg-[var(--bg-main)] focus-visible:bg-[var(--bg-main)]',
                        selected ? 'font-semibold text-[var(--primary-ink)]' : 'text-[var(--text-main)]',
                      )}
                    >
                      <Icon size={15} strokeWidth={1.6} aria-hidden="true" className="shrink-0 text-[var(--primary-ink)]" />
                      <span className="flex-1 truncate">{tCommon(`themePreview.seasons.${key}`)}</span>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        {swatches.map((hex) => (
                          <span
                            key={hex}
                            className="size-3 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                      <Check
                        size={14}
                        aria-hidden="true"
                        className={cn('shrink-0 text-[var(--primary-ink)]', selected ? 'opacity-100' : 'opacity-0')}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </AppPopover>
        )}

        {/* ---------- Đăng xuất / Về trang quản trị ---------- */}
        <div className="border-t border-[var(--border)] px-5 pb-5 pt-4">
          {isAdmin ? (
            <ActionLink href="/admin/dashboard" onClick={close} variant="dialog" size="sm" fullWidth icon={<LayoutDashboard />}>
              {tCommon('adminDashboard')}
            </ActionLink>
          ) : (
            <ActionButton
              variant="cancel"
              size="sm"
              fullWidth
              icon={<LogOut />}
              onClick={() => {
                close();
                setOpenConfirm(true);
              }}
            >
              {logoutLabel}
            </ActionButton>
          )}
        </div>
      </AppPopover>

      <LogoutDialog open={openConfirm} onOpenChange={setOpenConfirm} beforeRedirect={logoutAdminToo} />
    </>
  );
}

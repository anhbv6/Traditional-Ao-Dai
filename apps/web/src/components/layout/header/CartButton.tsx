'use client';

import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ArrowRight, Info, ShoppingBag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { formatVnd, type Locale } from '@repo/shared';
import {
  CartMiniItem,
  calculateCartTotals,
  isCustomCartItem,
  useCartHydrated,
  useCartStore,
} from '@/features/cart';
import { Link, usePathname } from '@/i18n/routing';
import { ActionLink } from '@/components/shared/ActionLink';
import { AppPopover } from '@/components/shared/AppPopover';
import { CountBadge } from './CountBadge';

type CartButtonProps = {
  label?: string;
  /** Bật bảng xem nhanh khi rê chuột (chỉ desktop — thiết bị cảm ứng bấm thẳng vào trang giỏ) */
  preview?: boolean;
};

const OPEN_DELAY = 80;
const CLOSE_DELAY = 180;
/** Ở chính trang giỏ / thanh toán thì xem nhanh là thừa */
const NO_PREVIEW_PATHS = ['/cart', '/checkout'];

/**
 * Nút giỏ hàng ở header:
 * - Desktop (`preview=true`): rê chuột mở dropdown xem nhanh, bấm icon không chuyển sang trang giỏ hàng (khách chọn nút trong dropdown).
 * - Mobile (`preview=false`): bấm mở thẳng trang `/cart`.
 * - Dropdown tối giản: bỏ tiêu đề lặp "Giỏ hàng (N)", tập trung danh sách + tạm tính + 2 nút Xem giỏ hàng / Thanh toán.
 */
export function CartButton({ label = 'Cart', preview = false }: CartButtonProps) {
  const t = useTranslations('CartPage');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const cartItems = useCartStore((state) => state.items);
  const selectedIds = useCartStore((state) => state.selectedIds);
  const cartReady = useCartHydrated();
  const { subtotal, savings, totalQuantity } = calculateCartTotals(cartItems);
  const hasCustomItems = cartItems.some(isCustomCartItem);

  const [isOpen, setIsOpen] = useState(false);
  const canPreview = preview && !NO_PREVIEW_PATHS.includes(pathname);
  const close = () => setIsOpen(false);

  const handleCheckoutFromMini = () => {
    // Nếu khách trước đó bỏ chọn toàn bộ ở trang giỏ, bấm Thanh toán từ mini-cart tự chọn lại toàn bộ sản phẩm trong giỏ
    if (selectedIds.length === 0 && cartItems.length > 0) {
      useCartStore.getState().setSelectedIds(cartItems.map((item) => item.id));
    }
    close();
  };

  const iconContent = (
    <>
      <ShoppingBag strokeWidth={1.5} aria-hidden="true" className="size-5 sm:size-[22px]" />
      <CountBadge count={totalQuantity} ready={cartReady} />
    </>
  );

  const triggerClass =
    'relative grid size-10 cursor-pointer place-items-center text-primary-ink transition-opacity hover:opacity-75 sm:size-11';

  const trigger = preview ? (
    <button
      type="button"
      data-cart-target
      aria-label={totalQuantity > 0 ? `${label} (${totalQuantity})` : label}
      onClick={() => {
        if (canPreview) setIsOpen((prev) => !prev);
      }}
      className={triggerClass}
    >
      {iconContent}
    </button>
  ) : (
    <Link
      href="/cart"
      data-cart-target
      aria-label={totalQuantity > 0 ? `${label} (${totalQuantity})` : label}
      onClick={close}
      className={triggerClass}
    >
      {iconContent}
    </Link>
  );

  return (
    <AppPopover
      disabled={!canPreview}
      open={isOpen}
      onOpenChange={setIsOpen}
      openOnHover
      delay={OPEN_DELAY}
      closeDelay={CLOSE_DELAY}
      width={372}
      showArrow={false}
      trigger={trigger}
    >
      {!cartReady ? (
        <div className="animate-pulse space-y-3 p-5" aria-hidden="true">
          <div className="flex gap-3">
            <div className="aspect-[3/4] w-14 bg-(--bg-secondary)" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="h-3.5 w-3/4 bg-(--bg-secondary)" />
              <div className="h-3 w-1/2 bg-(--bg-secondary)" />
            </div>
          </div>
        </div>
      ) : cartItems.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-6 text-center">
          <ShoppingBag size={24} strokeWidth={1.35} className="text-(--text-light)/75" />
          <p className="mt-2.5 text-[13px] text-(--text-light)">{t('mini.empty')}</p>
          <ActionLink href="/products" onClick={close} size="sm" className="mt-4" icon={<ArrowRight />} iconPosition="end">
            {t('mini.shopNow')}
          </ActionLink>
        </div>
      ) : (
        <>
          <ul
            data-lenis-prevent
            className="scrollbar-brand max-h-[320px] overflow-y-auto overscroll-contain border-b border-(--border)"
          >
            <AnimatePresence initial={false}>
              {cartItems.map((item) => (
                <CartMiniItem key={item.id} item={item} locale={locale} onNavigate={close} />
              ))}
            </AnimatePresence>
          </ul>

          <div className="px-5 pb-4 pt-3.5">
            {hasCustomItems ? (
              <p className="mb-3 flex items-start gap-1.5 bg-(--bg-secondary)/70 px-2.5 py-2 text-[11px] leading-4 text-(--text-light)">
                <Info size={13} strokeWidth={1.6} className="mt-0.5 shrink-0 text-(--primary-ink)" />
                <span>{t('mini.customDepositNote')}</span>
              </p>
            ) : null}

            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-(--text-light)">{t('mini.subtotal', { count: totalQuantity })}</span>
              <div className="text-right">
                <p className="font-[family-name:var(--font-playfair)] text-[19px] font-semibold tabular-nums text-(--primary-ink)">
                  {formatVnd(subtotal, locale)}
                </p>
                {savings > 0 ? (
                  <p className="text-[11px] tabular-nums text-(--sale-gold)">
                    {t('summary.savings')} {formatVnd(savings, locale)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <ActionLink href="/cart" onClick={close} variant="dialog" size="sm" fullWidth>
                {t('mini.viewCart')}
              </ActionLink>
              <ActionLink
                href="/checkout"
                onClick={handleCheckoutFromMini}
                variant="confirm"
                size="sm"
                fullWidth
                icon={<ArrowRight />}
                iconPosition="end"
              >
                {t('mini.checkout')}
              </ActionLink>
            </div>
          </div>
        </>
      )}
    </AppPopover>
  );
}

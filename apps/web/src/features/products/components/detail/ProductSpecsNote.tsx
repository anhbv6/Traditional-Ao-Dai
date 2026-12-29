'use client';

import { useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { type DisplayProduct } from '../../types/products.types';

/** Vạch kẻ nét đứt kiểu hoá đơn in (đồng bộ CheckoutOrderSummary) */
const DASHED = 'border-t border-dashed border-(--text-light)/40';
const EASE = [0.22, 1, 0.36, 1] as const;

interface ProductSpecsNoteProps {
  product: DisplayProduct;
  className?: string;
}

/**
 * Phiếu thông số & mô tả sản phẩm bên phải khối hero (có thể đóng / mở gọn):
 * - Khi mở sẽ trải mượt từ trên xuống dưới như tờ phiếu giấy của tiệm may.
 * - Gồm thông số cơ bản, hình thức bán (Một món / Theo bộ / May đo riêng), các món trong bộ (nếu có),
 *   mô tả sản phẩm, đặc tính thiết kế và mép răng cưa nhọn ở đáy.
 */
export function ProductSpecsNote({ product, className }: ProductSpecsNoteProps) {
  const t = useTranslations('Product');
  const [isOpen, setIsOpen] = useState(true);

  const saleModeLabel = product.saleMode
    ? t(`saleModes.${product.saleMode}`)
    : t(`purchaseTypes.${product.purchaseType}`);
  const hasSetItems = Boolean(product.setItems && product.setItems.length > 0);
  const descriptionText = (product.longDescription || product.description || '').trim();
  const hasAttributes = Boolean(product.attributes && product.attributes.length > 0);

  return (
    <aside
      aria-label={t('details.productInfo')}
      className={cn('flex flex-col drop-shadow-[0_10px_24px_rgba(42,10,18,0.08)]', className)}
    >
      {/* Thanh tiêu đề bấm để đóng / mở gọn phiếu thông số */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between gap-2 bg-(--bg-card) px-5 py-3.5 text-left transition-colors hover:bg-(--bg-secondary)/35"
      >
        <span className="text-[11px] font-semibold uppercase tracking-[1.4px] text-(--text-main)">
          {t('details.productInfo')}
        </span>
        <ChevronDown
          size={15}
          strokeWidth={1.7}
          aria-hidden="true"
          className={cn(
            'shrink-0 text-(--text-light) transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {/* Nội dung trải mượt từ trên xuống dưới khi mở */}
      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.div
            key="specs-note-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.36, ease: EASE }}
            className="overflow-hidden bg-(--bg-card)"
          >
            <div className={cn('px-5 pb-5 pt-4 text-[13px] [font-variant-numeric:lining-nums_tabular-nums]', DASHED)}>
              {/* Thông số cơ bản */}
              <dl className="space-y-2.5 text-xs leading-5">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-(--text-light)">{t('details.sku')}</dt>
                  <dd className="min-w-0 truncate text-right font-mono text-[11.5px] font-semibold text-(--text-main)">
                    {product.sku || product.id}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-(--text-light)">{t('details.category')}</dt>
                  <dd className="min-w-0 text-right font-semibold text-(--text-main)">{product.category}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-(--text-light)">{t('materialLabel')}</dt>
                  <dd className="min-w-0 text-right font-semibold text-(--text-main)">
                    {product.materialCode && product.material ? (
                      <Link
                        href={`/fabrics?fabric=${encodeURIComponent(product.materialCode)}`}
                        className="inline-flex items-center justify-end gap-1 text-(--primary-ink) underline decoration-(--primary-color)/35 underline-offset-3 transition-colors hover:decoration-(--primary-color)"
                      >
                        <span>{product.material}</span>
                        <ArrowUpRight size={12} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
                      </Link>
                    ) : (
                      product.material
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-(--text-light)">{t('purchaseTypeLabel')}</dt>
                  <dd className="min-w-0 text-right">
                    <span className="inline-flex items-center rounded-[2px] border border-(--primary-color)/30 bg-(--primary-color)/[0.07] px-2 py-0.5 text-[11px] font-medium text-(--primary-ink)">
                      {saleModeLabel}
                    </span>
                  </dd>
                </div>
              </dl>

              {/* Các món trong bộ (chỉ hiện với sản phẩm bán theo bộ) */}
              {hasSetItems ? (
                <div className={cn('mt-4 pt-3.5', DASHED)}>
                  <p className="text-[11px] font-semibold uppercase tracking-[1.2px] text-(--text-light)">
                    {t('details.setItems')}
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs leading-5">
                    {product.setItems!.map((item, index) => (
                      <li key={`${item.label}-${index}`} className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 text-(--text-main)">{item.label}</span>
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-(--primary-ink)">
                          ×{item.quantity}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Mô tả sản phẩm */}
              {descriptionText ? (
                <div className={cn('mt-4 pt-3.5', DASHED)}>
                  {/* <p className="text-[11px] font-semibold uppercase tracking-[1.2px] text-(--text-light)">
                    {t('details.description')}
                  </p> */}
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-5.5 text-(--text-main)/85">
                    {descriptionText}
                  </p>
                </div>
              ) : null}

              {/* Đặc tính thiết kế */}
              {hasAttributes ? (
                <ul className={cn('mt-4 space-y-2 pt-3.5 text-xs leading-5', DASHED)}>
                  {product.attributes!.map((attribute) => (
                    <li key={attribute.id} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-[7px] size-1.5 shrink-0 rounded-full bg-(--primary-color)/60"
                      />
                      <span className="min-w-0">
                        <span className="text-(--text-light)">{attribute.label}:</span>{' '}
                        <span className="font-medium text-(--text-main)">{attribute.value}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Mép giấy răng cưa nhọn ở đáy */}
      <div aria-hidden="true" className="receipt-sawtooth-edge" />
    </aside>
  );
}

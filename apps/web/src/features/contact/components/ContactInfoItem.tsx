import type { ComponentType } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ContactInfoItemProps {
  label: string;
  value: string;
  note?: string;
  href?: string;
  /** Liên kết ra ngoài (Zalo, bản đồ) mở tab mới */
  external?: boolean;
  /** Icon nhận diện kênh — icon lucide hoặc logo thương hiệu (ZaloIcon ở footer) cùng nhận `size` / `className` */
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  /** Cỡ icon (px) — logo chữ như Zalo cần to hơn icon nét */
  iconSize?: number;
}

/**
 * Một kênh liên hệ trong dải thông tin đầu trang: icon viền mảnh gọn gàng — nhãn nhỏ — giá trị rõ ràng — ghi chú ngắn.
 */
export function ContactInfoItem({ label, value, note, href, external, icon: Icon, iconSize = 19 }: ContactInfoItemProps) {
  const valueClass =
    'mt-1.5 block font-[family-name:var(--font-playfair)] text-[1.1875rem] font-semibold leading-snug text-[var(--text-main)] md:text-[1.3125rem] xl:text-[1.4375rem]';

  return (
    <div className="group flex items-center gap-4 py-5 sm:px-5 sm:py-6 sm:first:pl-0 sm:last:pr-0 lg:gap-5 lg:px-8">
      <span
        aria-hidden="true"
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-full border border-[var(--primary-color)]/30 bg-[var(--bg-card)] text-[var(--primary-ink)]',
          'transition-colors duration-300 group-hover:border-[var(--primary-color)] group-hover:bg-[var(--primary-color)] group-hover:text-white',
        )}
      >
        <Icon size={iconSize} strokeWidth={1.6} />
      </span>

      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-[2.5px] text-[var(--text-light)]">{label}</dt>
        <dd className="min-w-0">
          {href ? (
            <a
              href={href}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={`inline-flex max-w-full items-center gap-2 break-all transition-colors hover:text-[var(--primary-ink)] ${valueClass}`}
            >
              <span className="truncate">{value}</span>
              <ArrowUpRight
                size={17}
                strokeWidth={1.5}
                className="shrink-0 text-[var(--accent-color)] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </a>
          ) : (
            <span className={valueClass}>{value}</span>
          )}
          {note ? <span className="mt-1.5 block text-sm leading-6 text-[var(--text-light)]">{note}</span> : null}
        </dd>
      </div>
    </div>
  );
}

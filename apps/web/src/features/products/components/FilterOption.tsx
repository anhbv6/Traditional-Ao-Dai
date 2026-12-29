'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FilterOptionProps {
  label: string;
  selected: boolean;
  onToggle: () => void;
  /** `checkbox`: chọn nhiều · `radio`: chọn một */
  type?: 'checkbox' | 'radio';
  /** Số sản phẩm khớp — 0 thì làm mờ và khóa (trừ khi đang chọn) */
  count?: number;
  /** Phần tử đứng trước nhãn (ô màu…) */
  leading?: ReactNode;
  className?: string;
}

/**
 * Một dòng lựa chọn trong bộ lọc Cửa hàng: ô tích / nút tròn + nhãn + số lượng nhẹ bên phải.
 * Cả dòng là vùng bấm thoáng (≥ 36px), hover nền nhẹ giúp dễ quét và dễ chọn.
 */
export function FilterOption({ label, selected, onToggle, type = 'checkbox', count, leading, className }: FilterOptionProps) {
  const isEmpty = count === 0 && !selected;

  return (
    <button
      type="button"
      role={type}
      aria-checked={selected}
      onClick={onToggle}
      disabled={isEmpty}
      className={cn(
        'group/opt flex min-h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-[3px] px-2 py-1 text-left text-[13.5px] transition-colors',
        selected
          ? 'bg-[var(--primary-color)]/[0.06] text-[var(--primary-ink)]'
          : 'text-[var(--text-main)]/80 hover:bg-[var(--bg-secondary)]/55 hover:text-[var(--text-main)]',
        'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-3.5 shrink-0 place-items-center border transition-colors',
          type === 'radio' ? 'rounded-full' : 'rounded-[3px]',
          selected
            ? 'border-[var(--primary-color)] bg-[var(--primary-color)] text-white'
            : 'border-[var(--text-light)]/40 bg-[var(--bg-card)] group-hover/opt:border-[var(--primary-color)]'
        )}
      >
        {selected ? (
          type === 'radio' ? <span className="size-1.5 rounded-full bg-white" /> : <Check size={10} strokeWidth={3} />
        ) : null}
      </span>
      {leading}
      <span className={cn('min-w-0 flex-1 truncate', selected && 'font-medium')}>{label}</span>
      {count !== undefined ? (
        <span className={cn('shrink-0 text-[11px] tabular-nums', selected ? 'text-[var(--primary-ink)]/80' : 'text-[var(--text-light)]/70')}>
          {count}
        </span>
      ) : null}
    </button>
  );
}

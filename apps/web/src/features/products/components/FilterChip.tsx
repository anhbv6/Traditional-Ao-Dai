'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Một lựa chọn dạng thẻ gọn bật/tắt — dễ nhìn, dễ bấm, tự xuống dòng theo bề rộng cột */
export function FilterChip({
  label,
  count,
  selected,
  onToggle,
  leading,
  className,
}: {
  label: string;
  count?: number;
  selected: boolean;
  onToggle: () => void;
  leading?: ReactNode;
  className?: string;
}) {
  const isEmpty = count === 0 && !selected;

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      disabled={isEmpty}
      className={cn(
        'inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-[12.5px] transition-colors duration-200',
        selected
          ? 'border-[var(--primary-color)] bg-[var(--primary-color)] font-medium text-white'
          : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-main)]/80 hover:border-[var(--primary-color)]/70 hover:text-[var(--primary-ink)]',
        'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[var(--border)] disabled:hover:text-[var(--text-main)]/80',
        className
      )}
    >
      {leading}
      <span className="whitespace-nowrap">{label}</span>
      {count !== undefined ? (
        <span className={cn('text-[10px] tabular-nums', selected ? 'text-white/75' : 'text-[var(--text-light)]/75')}>
          {count}
        </span>
      ) : null}
    </button>
  );
}

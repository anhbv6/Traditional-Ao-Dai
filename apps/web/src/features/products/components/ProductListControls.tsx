'use client';

import type { ComponentType } from 'react';
import { Columns3, Columns4, Grid3x3, type LucideProps } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type CatalogFilterSize } from '@repo/shared/catalog';
import { cn } from '@/lib/utils';
import { AppTooltip } from '@/components/shared/AppTooltip';
import { InlineSelect } from '@/components/shared/InlineSelect';
import { type GridSize, type SortKey } from '../types/products.types';

const sortKeys: SortKey[] = ['newest', 'bestSeller', 'rating', 'priceAsc', 'priceDesc'];

/** Biểu tượng lưới cho từng số cột — nhìn là hiểu, không phải đoán ý nghĩa của số 3 / 4 / 5 */
const gridOptions: { size: GridSize; Icon: ComponentType<LucideProps> }[] = [
  { size: 3, Icon: Columns3 },
  { size: 4, Icon: Columns4 },
  { size: 5, Icon: Grid3x3 },
];

interface ProductListControlsProps {
  sizes?: CatalogFilterSize[];
  selectedSizes?: string[];
  onSizeChange?: (sizes: string[]) => void;
  sortKey: SortKey;
  onSortChange: (key: SortKey) => void;
  gridSize: GridSize;
  onGridSizeChange: (size: GridSize) => void;
  className?: string;
}

/**
 * Điều khiển nhanh trên thanh danh sách: Kích thước + Sắp xếp + số cột lưới.
 * Dùng component chung `InlineSelect` đồng bộ ngôn ngữ biên tập của cửa hàng.
 */
export function ProductListControls({
  sizes = [],
  selectedSizes = [],
  onSizeChange,
  sortKey,
  onSortChange,
  gridSize,
  onGridSizeChange,
  className,
}: ProductListControlsProps) {
  const t = useTranslations('ProductsPage.collection');
  const tf = useTranslations('ProductsPage.filter');

  const formatSizeLabel = (value: string) => {
    const upper = value.toUpperCase();
    if (upper === 'FREE_SIZE') return tf('freeSize');
    if (upper === 'CUSTOM') return tf('customSize');
    return value;
  };

  const sizeSelectValue =
    selectedSizes.length === 0 ? 'all' : selectedSizes.length === 1 ? selectedSizes[0] : '';
  const sizeDisplayText =
    selectedSizes.length === 0
      ? t('allCategories')
      : selectedSizes.map(formatSizeLabel).join(', ');

  const sizeOptions = [
    { value: 'all', label: t('allCategories') },
    ...sizes.map((size) => ({ value: size.value, label: formatSizeLabel(size.value) })),
  ];

  const sortOptions = sortKeys.map((key) => ({
    value: key,
    label: t(`sortOptions.${key}`),
  }));

  return (
    <div className={cn('flex items-center gap-4', className)}>
      {/* Kích thước — đặt cạnh Sắp xếp với cùng kiểu dropdown gọn */}
      {sizes.length > 0 && onSizeChange ? (
        <>
          <div className="hidden sm:block">
            <InlineSelect
              label={tf('sizeTitle')}
              options={sizeOptions}
              value={sizeSelectValue}
              displayValue={sizeDisplayText}
              highlightValue={selectedSizes.length > 0}
              valueClassName="max-w-28"
              onValueChange={(value) => {
                if (!value || value === 'all') {
                  onSizeChange([]);
                } else {
                  onSizeChange([value]);
                }
              }}
            />
          </div>
          <span aria-hidden="true" className="hidden h-4 w-px bg-(--border) sm:block" />
        </>
      ) : null}

      {/* Sắp xếp */}
      <InlineSelect<SortKey>
        label={t('sortByLabel')}
        placeholder={t('sortByPlaceholder')}
        options={sortOptions}
        value={sortKey}
        onValueChange={onSortChange}
      />

      {/* Số cột lưới (chỉ desktop) */}
      <span aria-hidden="true" className="hidden h-4 w-px bg-(--border) lg:block" />
      <div className="hidden items-center lg:flex" role="group" aria-label={t('columnsLabel')}>
        {gridOptions.map(({ size, Icon }) => {
          const isActive = gridSize === size;
          const label = t('columnsOption', { count: size });
          return (
            <AppTooltip key={size} content={label}>
              <button
                type="button"
                aria-pressed={isActive}
                aria-label={label}
                onClick={() => onGridSizeChange(size)}
                className={cn(
                  'grid size-8 cursor-pointer place-items-center transition-colors',
                  isActive ? 'text-(--primary-ink)' : 'text-(--text-light)/70 hover:text-(--text-main)'
                )}
              >
                <Icon size={17} strokeWidth={isActive ? 1.9 : 1.5} />
              </button>
            </AppTooltip>
          );
        })}
      </div>
    </div>
  );
}

'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatVnd } from '@repo/shared';
import { type CatalogPurchaseType, type PublicProductFilters } from '@repo/shared/catalog';
import { cn } from '@/lib/utils';
import { ProductSearchInput } from './ProductSearchInput';
import { FilterChip } from './FilterChip';
import { FilterOption } from './FilterOption';

/** Mốc giá tròn đẹp: 0 · 500k · 1tr · 2tr (tránh số lẻ kiểu 0,7tr / 1,3tr) */
function buildPricePresets(ceiling: number): number[] {
  if (ceiling <= 0) return [0];
  const niceStep =
    ceiling <= 1_000_000
      ? 250_000
      : ceiling <= 2_500_000
        ? 500_000
        : ceiling <= 6_000_000
          ? 1_000_000
          : Math.ceil(ceiling / 4 / 1_000_000) * 1_000_000;
  const ticks: number[] = [0];
  for (let v = niceStep; v < ceiling; v += niceStep) {
    ticks.push(v);
  }
  ticks.push(ceiling);
  if (ticks.length > 5) {
    return [0, ticks[Math.floor(ticks.length / 4)], ticks[Math.floor(ticks.length / 2)], ceiling];
  }
  return ticks;
}

function formatPriceShort(value: number, locale: string) {
  if (value <= 0) return '0';
  if (value < 1_000_000) return `${Math.round(value / 1_000)}k`;
  const millions = Math.round((value / 1_000_000) * 10) / 10;
  const formatted = Number.isInteger(millions)
    ? String(millions)
    : String(millions).replace('.', locale === 'vi' ? ',' : '.');
  return locale === 'vi' ? `${formatted}tr` : `${formatted}M`;
}

const PURCHASE_TYPE_IDS: readonly CatalogPurchaseType[] = ['ready', 'custom'];

/** Khóa định danh duy nhất cho 1 giá trị đặc tính (`GROUP_CODE:VALUE_CODE`) để không trùng mã `AV-0001` giữa các nhóm */
const toAttributeKey = (groupCode: string, valueCode: string) => `${groupCode}:${valueCode}`;

function matchesAttributeSelection(selected: string[], groupCode: string, valueCode: string): boolean {
  const composite = toAttributeKey(groupCode, valueCode).toUpperCase();
  const bare = valueCode.toUpperCase();
  return selected.some((token) => {
    const upper = token.toUpperCase();
    return upper.includes(':') ? upper === composite : upper === bare;
  });
}

interface FilterGroupsProps {
  locale: 'vi' | 'en';
  filters: PublicProductFilters;
  selectedCategory: string | null;
  setSelectedCategory: (slug: string | null) => void;
  selectedCollections: string[];
  setSelectedCollections: React.Dispatch<React.SetStateAction<string[]>>;
  selectedPurchaseTypes: CatalogPurchaseType[];
  setSelectedPurchaseTypes: React.Dispatch<React.SetStateAction<CatalogPurchaseType[]>>;
  selectedColors: string[];
  setSelectedColors: React.Dispatch<React.SetStateAction<string[]>>;
  selectedMaterials: string[];
  setSelectedMaterials: React.Dispatch<React.SetStateAction<string[]>>;
  selectedSizes: string[];
  setSelectedSizes: React.Dispatch<React.SetStateAction<string[]>>;
  selectedAttributes: string[];
  setSelectedAttributes: React.Dispatch<React.SetStateAction<string[]>>;
  onSaleOnly: boolean;
  setOnSaleOnly: (value: boolean) => void;
  priceLimit: number;
  priceCeiling: number;
  setPriceLimit: (limit: number) => void;
  onFilterChange: () => void;
  toggleValue: <T extends string>(value: T, values: T[], setter: React.Dispatch<React.SetStateAction<T[]>>) => void;
}

export type { FilterGroupsProps };

/** Props cột lọc desktop (gộp liền Search + Bộ lọc thành 1 khối ghim bám header) */
export interface FilterSidebarProps extends FilterGroupsProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

/**
 * Cột bên trái (desktop) gộp liền Ô tìm kiếm + Các nhóm lọc thành 1 khối duy nhất,
 * ghim bám ngay dưới header (`lg:sticky lg:top-(--site-header-h)`), thẳng hàng với thanh công cụ bên phải.
 */
export function FilterSidebar({ searchQuery, onSearchChange, ...groupProps }: FilterSidebarProps) {
  const asideRef = useRef<HTMLElement>(null);
  const searchHeaderRef = useRef<HTMLDivElement>(null);

  // Giữ cả khối Search + Bộ lọc bám sát header đồng bộ thanh công cụ bên phải:
  // cache các thông số đo (headerHeight, minHeight, viewportLimit) trong ResizeObserver thay vì đọc
  // getComputedStyle / offsetHeight ở mỗi nhịp scroll, và gom cập nhật trong rAF để tránh reflow gây giật.
  useEffect(() => {
    const aside = asideRef.current;
    const grid = aside?.parentElement;
    if (!aside || !grid) return;

    let headerHeight = 72;
    let minHeight = 67;
    let viewportLimit = window.innerHeight - headerHeight;
    let isVisible = false;
    let lastPx = -1;
    let rafId = 0;

    const measureMetrics = () => {
      isVisible = aside.offsetParent !== null;
      if (!isVisible) {
        if (lastPx !== -1) {
          aside.style.maxHeight = '';
          lastPx = -1;
        }
        return;
      }
      headerHeight =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-h')) || 72;
      minHeight = searchHeaderRef.current?.offsetHeight ?? 67;
      viewportLimit = window.innerHeight - headerHeight;
    };

    const syncMaxHeight = () => {
      rafId = 0;
      if (!isVisible) return;

      const gridRect = grid.getBoundingClientRect();
      const nextPx = Math.floor(
        gridRect.top <= headerHeight && gridRect.bottom < window.innerHeight
          ? Math.max(minHeight, gridRect.bottom - headerHeight)
          : viewportLimit
      );

      if (nextPx !== lastPx) {
        aside.style.maxHeight = `${nextPx}px`;
        lastPx = nextPx;
      }
    };

    const scheduleSync = () => {
      if (rafId === 0) rafId = window.requestAnimationFrame(syncMaxHeight);
    };

    const handleResize = () => {
      measureMetrics();
      scheduleSync();
    };

    measureMetrics();
    syncMaxHeight();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    const observer = new ResizeObserver(handleResize);
    observer.observe(grid);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', handleResize);
      observer.disconnect();
      aside.style.maxHeight = '';
    };
  }, []);

  return (
    <aside
      ref={asideRef}
      className="hidden lg:sticky lg:top-(--site-header-h) lg:z-20 lg:flex lg:max-h-[calc(100dvh-var(--site-header-h))] lg:flex-col lg:self-start lg:bg-[var(--bg-main)]"
    >
      <div
        ref={searchHeaderRef}
        className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-main)] pb-3.5 pt-3"
      >
        <ProductSearchInput value={searchQuery} onChange={onSearchChange} />
      </div>

      <div
        data-lenis-prevent
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6 pr-2.5 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]"
      >
        <FilterGroups {...groupProps} />
      </div>
    </aside>
  );
}

/**
 * Thẻ các bộ lọc đang bật — hiển thị ở thanh đầu vùng danh sách sản phẩm (cạnh Sắp xếp & Lưới),
 * trong sheet lọc mobile và trạng thái rỗng. Mỗi thẻ có nút ✕ để bỏ nhanh từng tiêu chí.
 */
export function ActiveFilters({
  searchQuery,
  onSearchChange,
  onClearAll,
  locale,
  filters,
  selectedCategory,
  setSelectedCategory,
  selectedCollections,
  setSelectedCollections,
  selectedPurchaseTypes,
  setSelectedPurchaseTypes,
  selectedColors,
  setSelectedColors,
  selectedMaterials,
  setSelectedMaterials,
  selectedSizes,
  setSelectedSizes,
  selectedAttributes,
  setSelectedAttributes,
  onSaleOnly,
  setOnSaleOnly,
  priceLimit,
  priceCeiling,
  setPriceLimit,
  onFilterChange,
  toggleValue,
}: FilterGroupsProps & {
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onClearAll?: () => void;
}) {
  const t = useTranslations('ProductsPage.filter');
  const tp = useTranslations('Product');
  const query = searchQuery?.trim();

  const formatSizeLabel = (size: string) => {
    const upper = size.toUpperCase();
    if (upper === 'FREE_SIZE') return t('freeSize');
    if (upper === 'CUSTOM') return t('customSize');
    return size;
  };

  const resolveCategoryLabel = (slug: string) => {
    for (const root of filters.categories) {
      if (root.slug === slug) return root.name[locale];
      const child = root.children.find((c) => c.slug === slug);
      if (child) return child.name[locale];
    }
    return slug;
  };

  const resolveColor = (code: string) =>
    filters.colors.find((c) => c.code.toLowerCase() === code.toLowerCase());

  const resolveMaterialLabel = (code: string) =>
    filters.materials.find((m) => m.code.toLowerCase() === code.toLowerCase())?.name[locale] ?? code;

  const resolveAttributeLabel = (token: string) => {
    const colonIdx = token.indexOf(':');
    if (colonIdx > 0) {
      const groupCode = token.slice(0, colonIdx).toLowerCase();
      const valueCode = token.slice(colonIdx + 1).toLowerCase();
      const group = filters.attributes.find((g) => g.groupCode.toLowerCase() === groupCode);
      const found = group?.values.find((v) => v.code.toLowerCase() === valueCode);
      if (found) return found.name[locale];
      return token.slice(colonIdx + 1);
    }
    for (const group of filters.attributes) {
      const found = group.values.find((v) => v.code.toLowerCase() === token.toLowerCase());
      if (found) return found.name[locale];
    }
    return token;
  };

  const chips: Array<{ key: string; label: string; swatch?: string; onRemove: () => void }> = [
    ...(query && onSearchChange ? [{ key: 'q', label: `“${query}”`, onRemove: () => onSearchChange('') }] : []),
    ...(selectedCategory
      ? [
          {
            key: `cat-${selectedCategory}`,
            label: resolveCategoryLabel(selectedCategory),
            onRemove: () => {
              setSelectedCategory(null);
              onFilterChange();
            },
          },
        ]
      : []),
    ...(onSaleOnly
      ? [
          {
            key: 'sale',
            label: t('onSaleOnly'),
            onRemove: () => {
              setOnSaleOnly(false);
              onFilterChange();
            },
          },
        ]
      : []),
    ...selectedCollections.map((slug) => ({
      key: `col-${slug}`,
      label: filters.collections.find((item) => item.slug === slug)?.name[locale] ?? slug,
      onRemove: () => toggleValue(slug, selectedCollections, setSelectedCollections),
    })),
    ...selectedPurchaseTypes.map((id) => ({
      key: `buy-${id}`,
      label: tp(`purchaseTypes.${id}`),
      onRemove: () => toggleValue(id, selectedPurchaseTypes, setSelectedPurchaseTypes),
    })),
    ...selectedColors.map((code) => {
      const color = resolveColor(code);
      return {
        key: `color-${code}`,
        label: color?.name[locale] ?? code,
        swatch: color?.hex,
        onRemove: () => toggleValue(code, selectedColors, setSelectedColors),
      };
    }),
    ...selectedMaterials.map((code) => ({
      key: `mat-${code}`,
      label: resolveMaterialLabel(code),
      onRemove: () => toggleValue(code, selectedMaterials, setSelectedMaterials),
    })),
    ...selectedSizes.map((size) => ({
      key: `size-${size}`,
      label: formatSizeLabel(size),
      onRemove: () => toggleValue(size, selectedSizes, setSelectedSizes),
    })),
    ...selectedAttributes.map((code) => ({
      key: `attr-${code}`,
      label: resolveAttributeLabel(code),
      onRemove: () => toggleValue(code, selectedAttributes, setSelectedAttributes),
    })),
    ...(priceLimit < priceCeiling
      ? [
          {
            key: 'price',
            label: t('priceUpTo', { max: formatVnd(priceLimit, locale) }),
            onRemove: () => {
              setPriceLimit(priceCeiling);
              onFilterChange();
            },
          },
        ]
      : []),
  ];

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label={t('activeTitle')} className="flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <li key={chip.key}>
            <button
              type="button"
              onClick={chip.onRemove}
              aria-label={t('removeFilter', { label: chip.label })}
              className="group/chip inline-flex max-w-full cursor-pointer items-center gap-2 rounded-[3px] border border-[var(--border)] bg-[var(--bg-card)] py-1.5 pl-3 pr-2 text-xs text-[var(--text-main)] transition-colors hover:border-[var(--primary-color)] hover:text-[var(--primary-ink)]"
            >
              {chip.swatch ? (
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full border border-black/15"
                  style={{ backgroundColor: chip.swatch }}
                />
              ) : null}
              <span className="truncate">{chip.label}</span>
              <X
                size={12}
                strokeWidth={1.9}
                className="shrink-0 text-[var(--text-light)] transition-colors group-hover/chip:text-[var(--primary-ink)]"
              />
            </button>
          </li>
        ))}
      </ul>
      {onClearAll && chips.length > 1 ? (
        <button
          type="button"
          onClick={onClearAll}
          className="ml-1 cursor-pointer text-xs text-[var(--text-light)] underline-offset-4 transition-colors hover:text-[var(--primary-ink)] hover:underline"
        >
          {t('clearAllShort')}
        </button>
      ) : null}
    </div>
  );
}

/**
 * Các nhóm lọc sắp theo quy luật từ tổng quát đến chi tiết:
 * 1. Danh mục (cây cha → con) → 2. Bộ sưu tập → 3. Hình thức mua → 4. Khoảng giá
 * → 5. Màu sắc → 6. Chất liệu → 7. Kích thước → 8. Đặc tính thiết kế động
 */
export function FilterGroups({
  locale,
  filters,
  selectedCategory,
  setSelectedCategory,
  selectedCollections,
  setSelectedCollections,
  selectedPurchaseTypes,
  setSelectedPurchaseTypes,
  selectedColors,
  setSelectedColors,
  selectedMaterials,
  setSelectedMaterials,
  selectedSizes,
  setSelectedSizes,
  selectedAttributes,
  setSelectedAttributes,
  onSaleOnly,
  setOnSaleOnly,
  priceLimit,
  priceCeiling,
  setPriceLimit,
  onFilterChange,
  toggleValue,
  showSizeFilter = false,
}: FilterGroupsProps & { showSizeFilter?: boolean }) {
  const t = useTranslations('ProductsPage.filter');
  const tc = useTranslations('ProductsPage.collection');
  const tp = useTranslations('Product');

  const clearGroup = <T extends string>(setter: React.Dispatch<React.SetStateAction<T[]>>) => () => {
    setter([]);
    onFilterChange();
  };
  const applyPrice = (limit: number) => {
    setPriceLimit(limit);
    onFilterChange();
  };
  const selectCategory = (slug: string | null) => {
    setSelectedCategory(slug);
    onFilterChange();
  };

  const formatSizeLabel = (size: string) => {
    const upper = size.toUpperCase();
    if (upper === 'FREE_SIZE') return t('freeSize');
    if (upper === 'CUSTOM') return t('customSize');
    return size;
  };

  const visibleCollections = filters.collections.filter(
    (col) => col.count > 0 || selectedCollections.includes(col.slug)
  );
  const pricePresets = buildPricePresets(priceCeiling);

  return (
    <div>
      {/* 1. Khoảng giá — đặt đầu tiên và luôn luôn mở */}
      <FilterSection
        title={t('priceTitle')}
        alwaysOpen
        activeCount={priceLimit < priceCeiling ? 1 : 0}
        onClear={() => applyPrice(priceCeiling)}
      >
        <p
          className={cn(
            'text-[13px]',
            priceLimit < priceCeiling ? 'font-medium text-[var(--primary-ink)]' : 'text-[var(--text-light)]'
          )}
        >
          {priceLimit < priceCeiling ? t('priceUpTo', { max: formatVnd(priceLimit, locale) }) : t('priceAll')}
        </p>
        <input
          type="range"
          min={0}
          max={priceCeiling}
          step={100_000}
          value={priceLimit}
          aria-label={t('priceTitle')}
          onChange={(event) => applyPrice(Number(event.target.value))}
          className="mt-2.5 h-1 w-full cursor-pointer accent-[var(--primary-color)]"
        />
        <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-light)]/85">
          {pricePresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => applyPrice(preset)}
              className={cn(
                'cursor-pointer px-0.5 tabular-nums transition-colors hover:text-[var(--primary-ink)]',
                priceLimit === preset && 'font-semibold text-[var(--primary-ink)]'
              )}
            >
              {formatPriceShort(preset, locale)}
            </button>
          ))}
        </div>
      </FilterSection>

      {/* 2. Danh mục (cây cha → con) */}
      {filters.categories.length > 0 && (
        <FilterSection
          title={t('categoryTitle')}
          defaultOpen
          activeCount={selectedCategory ? 1 : 0}
          showActiveCount={false}
          onClear={() => selectCategory(null)}
        >
          <ul className="space-y-0.5 pl-3">
            <li>
              <button
                type="button"
                aria-pressed={selectedCategory === null}
                onClick={() => selectCategory(null)}
                className={cn(
                  'flex min-h-8 w-full cursor-pointer items-center rounded-[3px] px-2 py-1 text-left text-[13px] transition-colors',
                  selectedCategory === null
                    ? 'bg-[var(--primary-color)]/[0.06] font-medium text-[var(--primary-ink)]'
                    : 'text-[var(--text-main)]/80 hover:bg-[var(--bg-secondary)]/55 hover:text-[var(--text-main)]'
                )}
              >
                <span>{tc('allCategories')}</span>
              </button>
            </li>

            {filters.categories.map((root) => {
              const isRootSelected = selectedCategory === root.slug;
              const hasSelectedChild = root.children.some((c) => c.slug === selectedCategory);
              const showChildren = root.children.length > 0 && (isRootSelected || hasSelectedChild || filters.categories.length <= 4);

              return (
                <li key={root.slug}>
                  <button
                    type="button"
                    aria-pressed={isRootSelected}
                    onClick={() => selectCategory(isRootSelected ? null : root.slug)}
                    className={cn(
                      'flex min-h-8 w-full cursor-pointer items-center rounded-[3px] px-2 py-1 text-left text-[13px] transition-colors',
                      isRootSelected
                        ? 'bg-[var(--primary-color)]/[0.06] font-medium text-[var(--primary-ink)]'
                        : hasSelectedChild
                          ? 'font-medium text-[var(--text-main)] hover:bg-[var(--bg-secondary)]/55'
                          : 'text-[var(--text-main)]/80 hover:bg-[var(--bg-secondary)]/55 hover:text-[var(--text-main)]'
                    )}
                  >
                    <span className="truncate">{root.name[locale]}</span>
                  </button>

                  {showChildren && (
                    <ul className="ml-2.5 mt-0.5 space-y-0.5 border-l border-[var(--border)] pl-2.5">
                      {root.children.map((child) => {
                        const isChildSelected = selectedCategory === child.slug;
                        return (
                          <li key={child.slug}>
                            <button
                              type="button"
                              aria-pressed={isChildSelected}
                              onClick={() => selectCategory(isChildSelected ? root.slug : child.slug)}
                              className={cn(
                                'flex min-h-7.5 w-full cursor-pointer items-center rounded-[3px] px-2 py-1 text-left text-[12.5px] transition-colors',
                                isChildSelected
                                  ? 'bg-[var(--primary-color)]/[0.06] font-medium text-[var(--primary-ink)]'
                                  : 'text-[var(--text-light)] hover:bg-[var(--bg-secondary)]/55 hover:text-[var(--text-main)]'
                              )}
                            >
                              <span className="truncate">{child.name[locale]}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </FilterSection>
      )}

      {/* 3. Đặc tính — đặt ngay dưới Danh mục, thụt lề rõ cấp con và dùng checkbox chọn nhiều */}
      {filters.attributes.length > 0 && (
        <FilterSection
          title={t('attributesTitle')}
          activeCount={selectedAttributes.length}
          onClear={clearGroup(setSelectedAttributes)}
        >
          <ul className="space-y-3 pl-4">
            {filters.attributes.map((group) => {
              const groupSelectedCount = group.values.filter((item) =>
                matchesAttributeSelection(selectedAttributes, group.groupCode, item.code)
              ).length;
              return (
                <li key={group.groupCode}>
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <span
                      className={cn(
                        'truncate text-[12px] font-semibold tracking-[0.02em]',
                        groupSelectedCount > 0 ? 'text-[var(--primary-ink)]' : 'text-[var(--text-light)]'
                      )}
                    >
                      {group.groupName[locale]}
                    </span>
                    {groupSelectedCount > 0 ? (
                      <span className="shrink-0 text-[11px] font-medium tabular-nums text-[var(--primary-ink)]">
                        ({groupSelectedCount})
                      </span>
                    ) : null}
                  </div>
                  <ul className="ml-1.5 space-y-0.5 border-l border-[var(--border)] pl-2.5">
                    {group.values.map((item) => {
                      const attrKey = toAttributeKey(group.groupCode, item.code);
                      const isSelected = matchesAttributeSelection(selectedAttributes, group.groupCode, item.code);
                      return (
                        <li key={attrKey}>
                          <FilterOption
                            label={item.name[locale]}
                            count={item.count}
                            selected={isSelected}
                            onToggle={() => toggleValue(attrKey, selectedAttributes, setSelectedAttributes)}
                            className="min-h-7.5 gap-2 px-2 py-1 text-[12.5px]"
                          />
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </FilterSection>
      )}

      {/* 4. Bộ sưu tập */}
      {visibleCollections.length > 0 && (
        <FilterSection
          title={t('collectionTitle')}
          defaultOpen
          activeCount={selectedCollections.length}
          onClear={clearGroup(setSelectedCollections)}
        >
          <div className="space-y-0.5 pl-3">
            {visibleCollections.map((col) => (
              <FilterOption
                key={col.slug}
                label={col.name[locale]}
                count={col.count}
                selected={selectedCollections.includes(col.slug)}
                onToggle={() => toggleValue(col.slug, selectedCollections, setSelectedCollections)}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 5. Hình thức mua (+ Đang giảm giá) */}
      <FilterSection
        title={t('purchaseTypeTitle')}
        defaultOpen
        activeCount={selectedPurchaseTypes.length + (onSaleOnly ? 1 : 0)}
        onClear={() => {
          setSelectedPurchaseTypes([]);
          setOnSaleOnly(false);
          onFilterChange();
        }}
      >
        <div className="space-y-0.5 pl-3">
          {PURCHASE_TYPE_IDS.map((id) => (
            <FilterOption
              key={id}
              label={tp(`purchaseTypes.${id}`)}
              count={filters.purchaseTypes[id]}
              selected={selectedPurchaseTypes.includes(id)}
              onToggle={() => toggleValue(id, selectedPurchaseTypes, setSelectedPurchaseTypes)}
            />
          ))}
          {(filters.sale !== null || onSaleOnly) && (
            <FilterOption
              label={t('onSaleOnly')}
              selected={onSaleOnly}
              onToggle={() => {
                setOnSaleOnly(!onSaleOnly);
                onFilterChange();
              }}
            />
          )}
        </div>
      </FilterSection>

      {/* 6. Màu sắc (lưới chấm màu tròn rõ sắc độ, dễ bấm) */}
      {filters.colors.length > 0 && (
        <FilterSection
          title={t('colorTitle')}
          activeCount={selectedColors.length}
          onClear={clearGroup(setSelectedColors)}
        >
          <div className="grid grid-cols-2 gap-1.5 pl-3">
            {filters.colors.map((color) => {
              const selected = selectedColors.includes(color.code);
              return (
                <button
                  key={color.code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleValue(color.code, selectedColors, setSelectedColors)}
                  className={cn(
                    'flex min-h-8.5 cursor-pointer items-center gap-2 rounded-[3px] border px-2 py-1 text-left text-[12.5px] transition-colors',
                    selected
                      ? 'border-[var(--primary-color)]/60 bg-[var(--primary-color)]/[0.06] font-medium text-[var(--primary-ink)]'
                      : 'border-transparent text-[var(--text-main)]/80 hover:border-[var(--border)] hover:bg-[var(--bg-card)] hover:text-[var(--text-main)]'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-3.5 shrink-0 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.28)] transition-shadow',
                      selected && 'ring-2 ring-[var(--primary-color)] ring-offset-1 ring-offset-[var(--bg-main)]'
                    )}
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="min-w-0 flex-1 truncate">{color.name[locale]}</span>
                </button>
              );
            })}
          </div>
        </FilterSection>
      )}

      {/* 7. Chất liệu */}
      {filters.materials.length > 0 && (
        <FilterSection
          title={t('materialTitle')}
          activeCount={selectedMaterials.length}
          onClear={clearGroup(setSelectedMaterials)}
        >
          <div className="space-y-0.5 pl-3">
            {filters.materials.map((material) => (
              <FilterOption
                key={material.code}
                label={material.name[locale]}
                count={material.count}
                selected={selectedMaterials.includes(material.code)}
                onToggle={() => toggleValue(material.code, selectedMaterials, setSelectedMaterials)}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 8. Kích thước — chỉ hiện trong sheet mobile < sm (desktop & tablet đã có dropdown trên thanh công cụ) */}
      {showSizeFilter && filters.sizes.length > 0 && (
        <div className="sm:hidden">
          <FilterSection
            title={t('sizeTitle')}
            activeCount={selectedSizes.length}
            onClear={clearGroup(setSelectedSizes)}
          >
            <div className="grid grid-cols-3 gap-1.5 pl-3">
              {filters.sizes.map((size) => (
                <FilterChip
                  key={size.value}
                  label={formatSizeLabel(size.value)}
                  selected={selectedSizes.includes(size.value)}
                  onToggle={() => toggleValue(size.value, selectedSizes, setSelectedSizes)}
                  className="w-full"
                />
              ))}
            </div>
          </FilterSection>
        </div>
      )}
    </div>
  );
}

/**
 * Một nhóm lọc đóng/mở gọn gàng — mũi tên nằm trước tên nhóm để phân tách rõ cấp tiêu đề với các mục con.
 * Hỗ trợ `alwaysOpen` cho nhóm luôn mở (VD: Khoảng giá ở đầu cột lọc).
 */
export function FilterSection({
  title,
  children,
  defaultOpen = false,
  alwaysOpen = false,
  activeCount = 0,
  showActiveCount = true,
  onClear,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  alwaysOpen?: boolean;
  activeCount?: number;
  showActiveCount?: boolean;
  onClear?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(alwaysOpen || defaultOpen || activeCount > 0);
  const t = useTranslations('ProductsPage.filter');

  return (
    <section className="border-b border-[var(--border)]/75 py-4 last:border-b-0">
      <div className="flex items-center gap-2">
        {alwaysOpen ? (
          <h3 className="flex min-h-7 flex-1 items-center gap-1.5 text-left font-[family-name:var(--font-playfair)] text-[15px] font-semibold tracking-normal text-[var(--text-main)]">
            <span>{title}</span>
          </h3>
        ) : (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
            className="flex min-h-7 flex-1 cursor-pointer items-center gap-1.5 text-left font-[family-name:var(--font-playfair)] text-[15px] font-semibold tracking-normal text-[var(--text-main)] transition-colors hover:text-[var(--primary-ink)]"
          >
            <ChevronRight
              size={14}
              strokeWidth={1.8}
              aria-hidden="true"
              className={cn(
                'shrink-0 text-[var(--text-light)]/80 transition-transform duration-300',
                isOpen && 'rotate-90 text-[var(--primary-ink)]'
              )}
            />
            <span>{title}</span>
            {showActiveCount && activeCount > 0 ? (
              <span className="font-[family-name:var(--font-lora)] text-[11px] font-medium text-[var(--primary-ink)] tabular-nums">
                ({activeCount})
              </span>
            ) : null}
          </button>
        )}
        {onClear && activeCount > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="shrink-0 cursor-pointer text-[11px] text-[var(--text-light)] transition-colors hover:text-[var(--primary-ink)]"
          >
            {t('clear')}
          </button>
        ) : null}
      </div>
      {alwaysOpen ? (
        <div className="pt-2">{children}</div>
      ) : (
        <div
          className={cn(
            'grid transition-[grid-template-rows] duration-300 ease-out',
            isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <div className="overflow-hidden">
            <div className="pt-2">{children}</div>
          </div>
        </div>
      )}
    </section>
  );
}

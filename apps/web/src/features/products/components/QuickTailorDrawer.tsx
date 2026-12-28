'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, ChevronDown, Ruler, Scissors, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatVnd, type Locale } from '@repo/shared';
import { ORDER_MEASUREMENT_KEYS, type OrderMeasurementKey, type OrderMeasurements } from '@repo/shared/orders';
import { MEASUREMENT_UNITS, THREE_POINT_KEYS } from '@repo/shared/sizing';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { ActionButton } from '@/components/shared/ActionButton';
import { QuantitySelector } from '@/components/shared/QuantitySelector';
import {
  Drawer,
  DrawerCloseButton,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@/components/ui/drawer';
import { showToast } from '@/components/ui/toast';
import { useAuthStore } from '@/features/auth';
import { useMeasurementDraftStore } from '@/features/bespoke';
import { MAX_LINE_QUANTITY, parseVndString, useCartStore } from '@/features/cart';
import { useMeasurementStore } from '@/features/profile';
import { fetchPublicProduct } from '../api/catalog.api';
import { type CatalogCard } from '../utils/catalogView';

interface QuickTailorDrawerProps {
  product: CatalogCard | null;
  locale: Locale;
  initialColor?: string;
  onClose: () => void;
}

const DEFAULT_CORE_KEYS: readonly OrderMeasurementKey[] = ['bust', 'waist', 'hips'];

/**
 * Panel trượt "Đặt may nhanh" ngay tại trang danh sách `/products`:
 * - Cho phép chọn màu, chọn nhanh bộ số đo đã lưu (hoặc số đo vừa nhập), nhập 3 vòng cơ bản
 *   (và mở rộng số đo chi tiết nếu muốn) rồi thêm thẳng vào giỏ mà không mất vị trí đang duyệt.
 * - Có liên kết sang trang chi tiết & hướng dẫn đo cho khách cần xem kỹ.
 */
export function QuickTailorDrawer({ product, locale, initialColor, onClose }: QuickTailorDrawerProps) {
  return (
    <Drawer
      direction="right"
      open={Boolean(product)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      shouldScaleBackground={false}
    >
      <DrawerContent
        direction="right"
        className="w-[min(94vw,440px)] rounded-none border-l border-[var(--border)] bg-[var(--bg-main)] font-[family-name:var(--font-lora)] text-[var(--text-main)]"
      >
        {product ? (
          <QuickTailorForm
            key={`${product.id}-${initialColor ?? ''}`}
            product={product}
            locale={locale}
            initialColor={initialColor}
            onClose={onClose}
          />
        ) : null}
      </DrawerContent>
    </Drawer>
  );
}

interface QuickTailorFormProps {
  product: CatalogCard;
  locale: Locale;
  initialColor?: string;
  onClose: () => void;
}

function QuickTailorForm({ product, locale, initialColor, onClose }: QuickTailorFormProps) {
  const t = useTranslations('Product');
  const user = useAuthStore((s) => s.user);
  const savedProfiles = useMeasurementStore((s) => s.profiles);
  const draftValues = useMeasurementDraftStore((s) => s.values);

  // Nạp chi tiết sản phẩm để lấy đúng danh sách cột số đo của bảng size và giá biến thể may đo theo màu
  const detailQuery = useQuery({
    queryKey: ['products', 'detail', product.id],
    queryFn: () => fetchPublicProduct(product.id),
    staleTime: 60_000,
  });

  const detail = detailQuery.data;
  const availableColors = product.colors;

  const [selectedColor, setSelectedColor] = useState<string>(
    (initialColor && availableColors.some((c) => c.name === initialColor) ? initialColor : availableColors[0]?.name) ?? ''
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [measurements, setMeasurements] = useState<Record<string, string>>({});
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState<boolean>(false);
  const [showErrors, setShowErrors] = useState<boolean>(false);

  // Xác định bộ cột số đo hợp lệ theo bảng size danh mục (mặc định 3 vòng cơ bản)
  const guideColumns = ORDER_MEASUREMENT_KEYS.filter((key) => detail?.sizeGuide?.columns.includes(key));
  const allColumns: readonly OrderMeasurementKey[] = guideColumns.length > 0 ? guideColumns : DEFAULT_CORE_KEYS;

  // Số đo bắt buộc: ưu tiên 3 vòng (ngực/eo/mông) nếu có trong bảng size; không thì lấy tối đa 3 cột đầu (VD quần)
  const coreFromThreePoint: readonly OrderMeasurementKey[] = THREE_POINT_KEYS.filter((key) =>
    allColumns.includes(key)
  );
  const coreKeys: readonly OrderMeasurementKey[] =
    coreFromThreePoint.length > 0 ? coreFromThreePoint : allColumns.slice(0, 3);
  const extraKeys = allColumns.filter((key) => !coreKeys.includes(key));

  // Giá theo màu + biến thể may đo (CUSTOM) nếu có trong detail, ngược lại lấy giá thẻ
  const matchedCustomVariant = detail?.variants.find(
    (v) => v.size === 'CUSTOM' && (!v.color || v.color === selectedColor)
  );
  const unitPrice = matchedCustomVariant?.price ?? product.numericPrice;
  const originalUnitPrice =
    matchedCustomVariant?.originalPrice ??
    (product.originalPrice ? parseVndString(product.originalPrice.vi) : undefined);

  const selectedColorObj = availableColors.find((c) => c.name === selectedColor);
  const previewImage = selectedColorObj?.imageSrc || product.imageSrc;
  const materialLabel = locale === 'en' ? product.materialEn || product.material : product.material;

  const hasSavedProfiles = Boolean(user && savedProfiles.length > 0);
  const hasDraft = Boolean(draftValues && Object.values(draftValues).some((v) => Number(v) > 0));

  const applyMeasurements = (presetId: string, source: Partial<Record<string, number | string>>) => {
    const next: Record<string, string> = {};
    for (const key of ORDER_MEASUREMENT_KEYS) {
      const val = source[key];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        next[key] = String(val);
      }
    }
    setMeasurements(next);
    setActivePresetId(presetId);
    setShowErrors(false);
    // Nếu bộ số đo có điền thêm thông số ngoài 3 vòng thì tự mở vùng bổ sung để khách dễ kiểm tra lại
    if (extraKeys.some((key) => Boolean(next[key]))) {
      setShowExtra(true);
    }
  };

  const handleFieldChange = (key: OrderMeasurementKey, value: string) => {
    setMeasurements((prev) => ({ ...prev, [key]: value }));
    setActivePresetId(null);
  };

  const isValidPositive = (value: string | undefined) => {
    const num = Number(value);
    return Number.isFinite(num) && num > 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const missingRequired = coreKeys.some((key) => !isValidPositive(measurements[key]));
    if (missingRequired) {
      setShowErrors(true);
      showToast.error(t('details.measurementsRequired'));
      return;
    }

    const filledKeys = allColumns.filter((key) => isValidPositive(measurements[key]));
    const labeledMeasurements = Object.fromEntries(
      filledKeys.map((key) => [t(`details.measurementLabels.${key}`), `${measurements[key]} ${MEASUREMENT_UNITS[key]}`])
    );
    const numericMeasurements: OrderMeasurements = Object.fromEntries(
      filledKeys.map((key) => [key, Number(measurements[key])])
    );

    // Lưu bản nháp số đo để lần đặt may kế tiếp khách chọn lại trong 1 chạm
    const draftPayload = Object.fromEntries(filledKeys.map((key) => [key, measurements[key]]));
    useMeasurementDraftStore.getState().save(draftPayload);

    useCartStore.getState().addItem({
      name: product.name[locale],
      slug: product.id,
      image: previewImage,
      price: unitPrice,
      originalPrice: originalUnitPrice,
      size: 'CUSTOM',
      color: selectedColor || undefined,
      measurements: labeledMeasurements,
      measurementValues: numericMeasurements,
      quantity,
    });

    showToast.action(
      t('cartAdded'),
      `${product.name[locale]} · ${t('details.customSize')}${selectedColor ? ` · ${selectedColor}` : ''}`
    );
    onClose();
  };

  const renderField = (key: OrderMeasurementKey, required: boolean) => {
    const value = measurements[key] ?? '';
    const hasError = showErrors && required && !isValidPositive(value);
    const unit = MEASUREMENT_UNITS[key];

    return (
      <label key={key} className="flex flex-col">
        <span className="mb-1 text-xs text-[var(--text-main)]/85">
          {t(`details.measurementLabels.${key}`)}
          {required ? <span className="text-[var(--primary-ink)]"> *</span> : null}
        </span>
        <div className="relative">
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min={1}
            value={value}
            onChange={(e) => handleFieldChange(key, e.target.value)}
            aria-invalid={hasError}
            placeholder="—"
            className={cn(
              'h-9 w-full rounded-[3px] border bg-[var(--bg-card)] pl-2.5 pr-8 text-sm tabular-nums text-[var(--text-main)] outline-none transition-colors placeholder:text-[var(--text-light)]/50',
              hasError
                ? 'border-[var(--destructive)] focus:border-[var(--destructive)]'
                : 'border-[var(--border)] hover:border-[var(--text-light)]/50 focus:border-[var(--primary-color)]'
            )}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[var(--text-light)]"
          >
            {unit}
          </span>
        </div>
      </label>
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex h-full min-h-0 flex-col">
      {/* Đầu drawer: ảnh sản phẩm + tên + giá */}
      <div className="flex shrink-0 items-start gap-3.5 border-b border-[var(--border)] px-5 pb-4 pt-5">
        <div className="relative aspect-[3/4] w-14 shrink-0 overflow-hidden bg-[var(--bg-secondary)]">
          <Image src={previewImage} alt={product.name[locale]} fill sizes="56px" className="object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--primary-ink)]">
            <Scissors size={12} strokeWidth={1.7} aria-hidden="true" />
            {t('quickTailor.title')}
          </p>
          <DrawerTitle className="mt-1 truncate font-[family-name:var(--font-playfair)] text-lg font-semibold normal-case tracking-normal text-[var(--text-main)]">
            {product.name[locale]}
          </DrawerTitle>
          <DrawerDescription className="sr-only">{t('quickTailor.description')}</DrawerDescription>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
            <span className="font-semibold text-[var(--primary-ink)]">{formatVnd(unitPrice, locale)}</span>
            {originalUnitPrice && originalUnitPrice > unitPrice ? (
              <span className="text-xs text-[var(--text-light)]/70 line-through">
                {formatVnd(originalUnitPrice, locale)}
              </span>
            ) : null}
            {materialLabel ? <span className="text-xs text-[var(--text-light)]">· {materialLabel}</span> : null}
          </div>
        </div>
        <DrawerCloseButton className="-mr-2 -mt-1.5 size-9 rounded-[3px]" />
      </div>

      {/* Thân cuộn độc lập */}
      <div
        data-lenis-prevent
        className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]"
      >
        {/* 1. Màu sắc */}
        {availableColors.length > 0 ? (
          <section>
            <div className="flex items-baseline justify-between">
              <h3 className="font-[family-name:var(--font-playfair)] text-[15px] font-semibold text-[var(--text-main)]">
                {t('details.color')}
              </h3>
              <span className="text-xs text-[var(--text-light)]">{selectedColor}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {availableColors.map((color) => {
                const isActive = selectedColor === color.name;
                return (
                  <button
                    key={color.name}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedColor(color.name)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-2 rounded-[3px] border px-2.5 py-1.5 text-xs transition-colors',
                      isActive
                        ? 'border-[var(--primary-color)] bg-[var(--primary-color)]/[0.06] font-medium text-[var(--primary-ink)]'
                        : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-main)]/85 hover:border-[var(--text-light)]/60'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="size-3.5 shrink-0 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.28)]"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span>{color.name}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* 2. Chọn nhanh bộ số đo đã lưu / bản nháp vừa nhập */}
        {hasSavedProfiles || hasDraft ? (
          <section className="rounded-[3px] border border-[var(--border)]/80 bg-[var(--bg-secondary)]/55 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-main)]">
              <Sparkles size={13} strokeWidth={1.7} className="text-[var(--primary-ink)]" aria-hidden="true" />
              {hasSavedProfiles ? t('quickTailor.savedProfiles') : t('quickTailor.useDraft')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {hasSavedProfiles
                ? savedProfiles.map((profile) => {
                    const isSelected = activePresetId === profile.id;
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => applyMeasurements(profile.id, profile.values)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-xs transition-colors',
                          isSelected
                            ? 'border-[var(--primary-color)] bg-[var(--primary-color)] text-white'
                            : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--primary-color)]/60 hover:text-[var(--primary-ink)]'
                        )}
                      >
                        <span>{profile.profileName}</span>
                        {profile.isDefault ? (
                          <span className={cn('text-[10px]', isSelected ? 'text-white/80' : 'text-[var(--text-light)]')}>
                            · {t('quickTailor.defaultBadge')}
                          </span>
                        ) : null}
                      </button>
                    );
                  })
                : null}
              {hasDraft && draftValues ? (
                <button
                  type="button"
                  onClick={() => applyMeasurements('draft', draftValues)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-xs transition-colors',
                    activePresetId === 'draft'
                      ? 'border-[var(--primary-color)] bg-[var(--primary-color)] text-white'
                      : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-main)] hover:border-[var(--primary-color)]/60 hover:text-[var(--primary-ink)]'
                  )}
                >
                  {t('quickTailor.useDraft')}
                </button>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 3. Số đo cơ bản (bắt buộc) */}
        <section>
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 font-[family-name:var(--font-playfair)] text-[15px] font-semibold text-[var(--text-main)]">
              <Ruler size={14} strokeWidth={1.6} className="text-[var(--primary-ink)]" aria-hidden="true" />
              {t('quickTailor.coreMeasurements')}
            </h3>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2.5">
            {coreKeys.map((key) => renderField(key, true))}
          </div>
          {showErrors && coreKeys.some((key) => !isValidPositive(measurements[key])) ? (
            <p className="mt-2 text-xs text-[var(--destructive)]">{t('quickTailor.requiredHint')}</p>
          ) : null}

          {/* Số đo chi tiết hơn (tùy chọn, thu gọn mặc định cho thoáng) */}
          {extraKeys.length > 0 ? (
            <div className="mt-4 border-t border-[var(--border)]/70 pt-3">
              <button
                type="button"
                aria-expanded={showExtra}
                onClick={() => setShowExtra((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-[var(--text-light)] transition-colors hover:text-[var(--primary-ink)]"
              >
                <span>{t('quickTailor.extraMeasurements')}</span>
                <ChevronDown
                  size={14}
                  strokeWidth={1.7}
                  className={cn('transition-transform duration-200', showExtra && 'rotate-180')}
                />
              </button>
              {showExtra ? (
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {extraKeys.map((key) => renderField(key, false))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* 4. Số lượng */}
        <section className="flex items-center justify-between border-t border-[var(--border)]/75 pt-4">
          <span className="font-[family-name:var(--font-playfair)] text-[15px] font-semibold text-[var(--text-main)]">
            {t('quickTailor.quantityLabel')}
          </span>
          <QuantitySelector
            value={quantity}
            onChange={setQuantity}
            max={MAX_LINE_QUANTITY}
            labels={{ decrease: t('quantity.decrease'), increase: t('quantity.increase') }}
          />
        </section>

        {/* Liên kết xem chi tiết & bảng hướng dẫn đo */}
        <div className="pt-1">
          <Link
            href={`/products/${product.id}`}
            onClick={onClose}
            className="inline-flex items-center gap-1 text-xs text-[var(--text-light)] underline-offset-4 transition-colors hover:text-[var(--primary-ink)] hover:underline"
          >
            <span>{t('quickTailor.viewDetailLink')}</span>
            <ArrowUpRight size={13} strokeWidth={1.7} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Chân drawer cố định: Tạm tính + nút Thêm vào giỏ */}
      <div className="shrink-0 border-t border-[var(--border)] bg-[var(--bg-main)] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-baseline justify-between text-sm">
          <span className="text-[var(--text-light)]">{t('quickTailor.subtotal')}</span>
          <span className="font-semibold text-[var(--primary-ink)]">{formatVnd(unitPrice * quantity, locale)}</span>
        </div>
        <ActionButton type="submit" variant="confirm" size="md" className="min-h-11 w-full">
          {t('addToCart')}
        </ActionButton>
      </div>
    </form>
  );
}

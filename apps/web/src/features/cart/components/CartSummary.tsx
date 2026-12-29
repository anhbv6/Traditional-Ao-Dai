"use client";

import React from "react";
import { ArrowRight, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { ActionButton } from "@/components/shared/ActionButton";
import { ActionLink } from "@/components/shared/ActionLink";
import { type ActiveDiscount, type CartTotals } from "../types/cart.types";

interface CartSummaryProps {
  totals: CartTotals;
  activeDiscount: ActiveDiscount | null;
  locale: Locale;
  hasCustomItems: boolean;
  selectedCount: number;
  onBeforeCheckout?: () => void;
  /** Khối mã giảm giá đặt gọn trong thẻ tóm tắt */
  promoSlot?: React.ReactNode;
}

/**
 * Tóm tắt đơn hàng tính đúng theo các sản phẩm đã tick chọn:
 * - Chưa tick sản phẩm nào → khóa nút thanh toán và nhắc chọn ít nhất 1 sản phẩm.
 * - Chỉ hiển thị ghi chú may đo khi trong các món đã chọn có sản phẩm may đo.
 */
export function CartSummary({
  totals,
  activeDiscount,
  locale,
  hasCustomItems,
  selectedCount,
  onBeforeCheckout,
  promoSlot,
}: CartSummaryProps) {
  const t = useTranslations("CartPage");
  const { subtotal, discountAmount, savings, total, totalQuantity } = totals;
  const totalSaved = savings + discountAmount;
  const cannotCheckout = selectedCount === 0 || totalQuantity === 0;
  const checkoutLabel =
    totalQuantity > 0 ? t("summary.checkoutWithCount", { count: totalQuantity }) : t("summary.checkout");

  return (
    <div className="border border-(--border) bg-(--bg-card) p-5 sm:p-6">
      <h2 className="m-0 font-[family-name:var(--font-playfair)] text-lg font-semibold text-(--text-main) sm:text-xl">
        {t("summary.title")}
      </h2>

      <dl className="mt-5 space-y-2.5 text-[13px]">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-(--text-light)">{t("summary.items", { count: totalQuantity })}</dt>
          <dd className="tabular-nums text-(--text-main)">{formatVnd(subtotal, locale)}</dd>
        </div>

        {activeDiscount && discountAmount > 0 ? (
          <div className="flex items-center justify-between gap-4">
            <dt className="text-(--text-light)">
              {t("summary.discount")}{" "}
              <span className="text-[11px] font-semibold tracking-[1px] text-(--sale-gold)">{activeDiscount.code}</span>
            </dt>
            <dd className="tabular-nums text-(--sale-gold)">−{formatVnd(discountAmount, locale)}</dd>
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-4">
          <dt className="text-(--text-light)">{t("summary.shipping")}</dt>
          <dd className="text-right text-(--text-light)">{t("summary.shippingAtCheckout")}</dd>
        </div>
      </dl>

      {promoSlot ? <div className="mt-5 border-t border-(--border) pt-4">{promoSlot}</div> : null}

      {hasCustomItems ? (
        <p className="mt-4 flex gap-2 bg-(--bg-secondary)/70 px-3 py-2.5 text-xs leading-5 text-(--text-light)">
          <Info size={14} strokeWidth={1.6} className="mt-0.5 shrink-0 text-(--primary-ink)" />
          <span>{t("summary.customNote")}</span>
        </p>
      ) : null}

      <div className="mt-5 border-t border-(--border) pt-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[1.8px] text-(--text-main)">
              {t("summary.total")}
            </p>
            <p className="mt-0.5 text-[11px] text-(--text-light)">{t("summary.vatNote")}</p>
          </div>
          <p className="font-[family-name:var(--font-playfair)] text-2xl font-semibold tabular-nums text-(--primary-ink)">
            {formatVnd(total, locale)}
          </p>
        </div>

        {totalSaved > 0 ? (
          <p className="mt-1.5 text-right text-xs text-(--sale-gold)">
            {t("summary.savings")} <span className="font-semibold tabular-nums">{formatVnd(totalSaved, locale)}</span>
          </p>
        ) : null}
      </div>

      {cannotCheckout ? (
        <>
          <p className="mt-4 text-xs text-(--text-light)">{t("summary.selectRequired")}</p>
          <ActionButton
            type="button"
            variant="disabled"
            size="lg"
            fullWidth
            disabled
            icon={<ArrowRight />}
            iconPosition="end"
            className="mt-3"
          >
            {checkoutLabel}
          </ActionButton>
        </>
      ) : (
        <ActionLink
          href="/checkout"
          onClick={onBeforeCheckout}
          variant="confirm"
          size="lg"
          fullWidth
          icon={<ArrowRight />}
          iconPosition="end"
          className="mt-5"
        >
          {checkoutLabel}
        </ActionLink>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { MAX_LINE_QUANTITY, getCartItemHref, getDiscountPercent } from "../utils/pricing";
import { type ResolvedCartItem } from "../types/cart.types";
import { QuantityStepper } from "./QuantityStepper";

const EASE = [0.22, 1, 0.36, 1] as const;
const FALLBACK_IMAGE = "/logo.png";

interface CartItemListProps {
  cartItems: ResolvedCartItem[];
  selectedSet: Set<string>;
  locale: Locale;
  onToggleSelect: (id: string) => void;
  handleQuantityChange: (id: string, quantity: number) => void;
  handleRemoveItem: (id: string) => void;
}

function CartLineImage({ item, disabled }: { item: ResolvedCartItem; disabled: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = failed || !item.image ? FALLBACK_IMAGE : item.image;
  const isFallback = failed || !item.image;

  const content = (
    <Image
      src={src}
      alt={item.name}
      fill
      sizes="88px"
      className={cn(
        "transition-transform duration-[1000ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
        isFallback ? "object-contain p-2.5" : "object-cover object-top",
        disabled ? "opacity-55 grayscale-[35%]" : "group-hover/img:scale-105"
      )}
      onError={() => setFailed(true)}
    />
  );

  const frameClass = "relative aspect-[3/4] w-[72px] shrink-0 overflow-hidden bg-(--bg-secondary) sm:w-[82px]";

  if (item.isUnavailable) {
    return <div className={frameClass}>{content}</div>;
  }

  return (
    <Link href={getCartItemHref(item)} className={cn("group/img block", frameClass)}>
      {content}
    </Link>
  );
}

/**
 * Danh sách sản phẩm trong giỏ dạng dòng ngang gọn (không dư khoảng trống):
 * - Desktop (`sm+`): [Checkbox] · [Ảnh 3:4 gọn] · [Tên + phân loại + số đo] · [Số lượng] · [Giá / thành tiền] · [Xóa]
 * - Mobile (`< sm`): [Checkbox] · [Ảnh] · [Thông tin + hàng điều khiển gọn bên dưới]
 */
export function CartItemList({
  cartItems,
  selectedSet,
  locale,
  onToggleSelect,
  handleQuantityChange,
  handleRemoveItem,
}: CartItemListProps) {
  const t = useTranslations("CartPage");
  const stepperLabels = {
    decrease: t("item.decrease"),
    increase: t("item.increase"),
    quantity: t("item.quantity"),
    maxReached: t("item.maxReached", { max: MAX_LINE_QUANTITY }),
  };

  return (
    <ul className="border-t border-(--border)">
      <AnimatePresence initial={false}>
        {cartItems.map((item, index) => {
          const lineTotal = item.price * item.quantity;
          const measurements = item.measurements ? Object.entries(item.measurements) : [];
          const discountPercent = getDiscountPercent(item.price, item.originalPrice);
          const blocked = item.isUnavailable || item.isOutOfStock;
          const checked = !blocked && selectedSet.has(item.id);

          return (
            <motion.li
              key={item.id}
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0, transition: { duration: 0.28, ease: EASE } }}
              transition={{ duration: 0.4, ease: EASE, delay: Math.min(index, 6) * 0.025 }}
              className="overflow-hidden border-b border-(--border) last:border-b-0"
            >
              <article className="flex items-start gap-3 py-4 sm:items-center sm:gap-4">
                <div className="pt-1 sm:pt-0">
                  <Checkbox
                    checked={checked}
                    disabled={blocked}
                    onCheckedChange={() => onToggleSelect(item.id)}
                    aria-label={t("item.selectItem", { name: item.name })}
                  />
                </div>

                <CartLineImage item={item} disabled={blocked} />

                {/* Thông tin sản phẩm */}
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex flex-wrap items-center gap-2 empty:hidden">
                    {item.isCustom ? (
                      <span className="text-[10px] font-semibold uppercase tracking-[1.6px] text-(--primary-ink)">
                        {t("item.custom")}
                      </span>
                    ) : null}
                    {item.isUnavailable ? (
                      <span className="border border-(--border) bg-(--bg-secondary) px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[1px] text-(--text-light)">
                        {t("item.unavailable")}
                      </span>
                    ) : item.isOutOfStock ? (
                      <span className="border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[1px] text-amber-800">
                        {t("item.outOfStock")}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="m-0 text-[15px] leading-snug">
                    {item.isUnavailable ? (
                      <span className="line-clamp-2 font-[family-name:var(--font-playfair)] font-semibold text-(--text-light)">
                        {item.name}
                      </span>
                    ) : (
                      <Link
                        href={getCartItemHref(item)}
                        className={cn(
                          "line-clamp-2 font-[family-name:var(--font-playfair)] font-semibold transition-colors hover:text-(--primary-ink)",
                          blocked ? "text-(--text-light)" : "text-(--text-main)"
                        )}
                      >
                        {item.name}
                      </Link>
                    )}
                  </h3>

                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-(--text-light)">
                    {item.color ? (
                      <span>
                        {t("item.color")}: <span className="text-(--text-main)">{item.color}</span>
                      </span>
                    ) : null}
                    {!item.isCustom ? (
                      <>
                        {item.color ? <span aria-hidden="true">·</span> : null}
                        <span>
                          {t("item.size")}: <span className="text-(--text-main)">{item.size}</span>
                        </span>
                      </>
                    ) : !item.color ? (
                      <span>{t("item.tailoredFit")}</span>
                    ) : null}
                    {!blocked && discountPercent > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-(--sale-gold)">{t("item.off", { percent: discountPercent })}</span>
                      </>
                    ) : null}
                  </p>

                  {measurements.length > 0 ? (
                    <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 border-l-2 border-(--accent-color) bg-(--bg-secondary)/65 px-2.5 py-1.5 text-[11px] text-(--text-light)">
                      <dt className="sr-only">{t("item.measurements")}</dt>
                      {measurements.map(([label, value]) => (
                        <dd key={label}>
                          {label} <span className="font-semibold text-(--text-main)">{value}</span>
                        </dd>
                      ))}
                    </dl>
                  ) : null}

                  {/* Mobile (< sm): số lượng · giá · xóa trên 1 hàng gọn */}
                  <div className="mt-3 flex items-center justify-between gap-2 sm:hidden">
                    {!blocked ? (
                      <QuantityStepper
                        value={item.quantity}
                        onChange={(q) => handleQuantityChange(item.id, q)}
                        labels={stepperLabels}
                      />
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-2.5">
                      {!blocked ? (
                        <div className="text-right tabular-nums">
                          <p className="text-sm font-semibold text-(--primary-ink)">{formatVnd(lineTotal, locale)}</p>
                          {discountPercent > 0 ? (
                            <p className="text-[11px] text-(--text-light)/75 line-through">
                              {formatVnd((item.originalPrice ?? 0) * item.quantity, locale)}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        aria-label={`${t("item.remove")}: ${item.name}`}
                        title={t("item.remove")}
                        className="grid size-7 cursor-pointer place-items-center text-(--text-light)/70 transition-colors hover:text-(--destructive)"
                      >
                        <X size={15} strokeWidth={1.7} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Desktop (sm+): Số lượng · Thành tiền · Xóa thẳng hàng, không còn khoảng trống thừa */}
                <div className="hidden shrink-0 items-center gap-4 md:gap-5 sm:flex">
                  {!blocked ? (
                    <QuantityStepper
                      value={item.quantity}
                      onChange={(q) => handleQuantityChange(item.id, q)}
                      labels={stepperLabels}
                    />
                  ) : null}

                  <div className="w-[108px] text-right tabular-nums">
                    <p
                      className={cn(
                        "text-[15px] font-semibold",
                        blocked ? "text-(--text-light) line-through" : "text-(--primary-ink)"
                      )}
                    >
                      {formatVnd(lineTotal, locale)}
                    </p>
                    {!blocked && item.quantity > 1 ? (
                      <p className="mt-0.5 text-[11px] text-(--text-light)">
                        {t("item.unitPrice", { price: formatVnd(item.price, locale) })}
                      </p>
                    ) : !blocked && discountPercent > 0 ? (
                      <p className="mt-0.5 text-[11px] text-(--text-light)/75 line-through">
                        {formatVnd(item.originalPrice ?? 0, locale)}
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label={`${t("item.remove")}: ${item.name}`}
                    title={t("item.remove")}
                    className="grid size-7 cursor-pointer place-items-center text-(--text-light)/65 transition-colors hover:text-(--destructive)"
                  >
                    <X size={15} strokeWidth={1.7} />
                  </button>
                </div>
              </article>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

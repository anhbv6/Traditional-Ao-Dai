"use client";

import React, { useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatVnd, type Locale } from "@repo/shared";
import { Link } from "@/i18n/routing";
import { QuantitySelector } from "@/components/shared/QuantitySelector";
import { useCartStore } from "../store/cartStore";
import { useCartUndo } from "../hooks/useCartUndo";
import {
  MAX_LINE_QUANTITY,
  formatCartVariantSummary,
  getCartItemHref,
} from "../utils/pricing";
import { type CartItem } from "../types/cart.types";

const EASE = [0.22, 1, 0.36, 1] as const;
const FALLBACK_IMAGE = "/logo.png";

interface CartMiniItemProps {
  item: CartItem;
  locale: Locale;
  /** Gọi khi bấm link sang trang chi tiết (vd. đóng giỏ mini) */
  onNavigate?: () => void;
}

/**
 * Một dòng sản phẩm gọn trong giỏ mini hover ở header:
 * - Ảnh có fallback an toàn · tên · phân loại sạch (không lặp "Size May đo · May đo").
 * - Chỉnh số lượng ngay tại chỗ · nút xoá luôn dễ thấy · thành tiền căn phải.
 */
export function CartMiniItem({ item, locale, onNavigate }: CartMiniItemProps) {
  const t = useTranslations("CartPage");
  const { updateQuantity } = useCartStore.getState();
  const { removeWithUndo } = useCartUndo();
  const [imgFailed, setImgFailed] = useState(false);

  const lineTotal = item.price * item.quantity;
  const variant = formatCartVariantSummary(item, {
    size: t("item.size"),
    custom: t("item.custom"),
  });

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="group relative flex gap-3.5 overflow-hidden border-b border-(--border) px-5 py-3.5 transition-colors last:border-b-0 hover:bg-(--bg-main)"
    >
      <Link
        href={getCartItemHref(item)}
        onClick={onNavigate}
        className="relative aspect-[3/4] w-14 shrink-0 overflow-hidden bg-(--bg-secondary)"
      >
        <Image
          src={imgFailed || !item.image ? FALLBACK_IMAGE : item.image}
          alt={item.name}
          fill
          sizes="56px"
          className={imgFailed || !item.image ? "object-contain p-2" : "object-cover object-top"}
          onError={() => setImgFailed(true)}
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <Link
            href={getCartItemHref(item)}
            onClick={onNavigate}
            className="line-clamp-1 flex-1 font-[family-name:var(--font-playfair)] text-[14px] font-semibold leading-snug text-(--text-main) transition-colors hover:text-(--primary-ink)"
          >
            {item.name}
          </Link>
          <button
            type="button"
            onClick={() => removeWithUndo(item.id)}
            aria-label={`${t("item.remove")}: ${item.name}`}
            title={t("item.remove")}
            className="-mr-1 -mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center text-(--text-light)/55 transition-colors hover:text-(--destructive)"
          >
            <X size={13} strokeWidth={1.7} />
          </button>
        </div>

        <p className="mt-0.5 truncate text-[11px] text-(--text-light)">{variant}</p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <QuantitySelector
            size="sm"
            value={item.quantity}
            onChange={(quantity) => updateQuantity(item.id, quantity)}
            max={MAX_LINE_QUANTITY}
            background="var(--bg-card)"
            labels={{ decrease: t("item.decrease"), increase: t("item.increase") }}
          />

          <div className="text-right leading-tight tabular-nums">
            <p className="text-[13px] font-semibold text-(--primary-ink)">{formatVnd(lineTotal, locale)}</p>
            {item.quantity > 1 ? (
              <p className="mt-0.5 text-[10px] text-(--text-light)">
                {t("mini.each", { price: formatVnd(item.price, locale) })}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </motion.li>
  );
}

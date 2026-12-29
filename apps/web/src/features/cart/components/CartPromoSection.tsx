"use client";

import React, { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Tag, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { ActionButton } from "@/components/shared/ActionButton";
import { TextField } from "@/components/shared/TextField";
import { cn } from "@/lib/utils";
import { type ActiveDiscount } from "../types/cart.types";

interface CartPromoSectionProps {
  promoCode: string;
  setPromoCode: (code: string) => void;
  handleApplyPromo: (e: React.FormEvent) => void;
  handleRemovePromo: () => void;
  promoError: string | null;
  activeDiscount: ActiveDiscount | null;
  promoDescription: string | null;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Mã giảm giá dạng gập gọn:
 * - Chưa có mã: thu gọn thành dòng "Có mã giảm giá?" để khung tóm tắt thoáng, bấm mới bung ô nhập.
 * - Đã lưu mã: hiện thẻ mã gọn kèm ghi chú sẽ kiểm tra tại bước thanh toán và nút gỡ.
 */
export function CartPromoSection({
  promoCode,
  setPromoCode,
  handleApplyPromo,
  handleRemovePromo,
  promoError,
  activeDiscount,
  promoDescription,
}: CartPromoSectionProps) {
  const t = useTranslations("CartPage");
  const inputId = useId();
  const [expanded, setExpanded] = useState(false);
  const isOpen = expanded || Boolean(promoError) || promoCode.length > 0;

  if (activeDiscount) {
    return (
      <div className="flex items-center justify-between gap-3 border border-dashed border-(--sale-gold)/60 bg-(--bg-secondary)/55 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Tag size={14} strokeWidth={1.6} className="shrink-0 text-(--sale-gold)" />
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[1.4px] text-(--text-main)">{activeDiscount.code}</p>
            <p className="truncate text-[11px] text-(--text-light)">{promoDescription}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRemovePromo}
          aria-label={t("promo.remove")}
          title={t("promo.remove")}
          className="grid size-7 shrink-0 cursor-pointer place-items-center text-(--text-light) transition-colors hover:bg-(--bg-card) hover:text-(--destructive)"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-xs font-medium text-(--text-light) transition-colors hover:text-(--text-main)"
      >
        <span className="inline-flex items-center gap-2">
          <Tag size={14} strokeWidth={1.6} className="text-(--accent-color)" />
          <span>{t("promo.toggleLabel")}</span>
        </span>
        <ChevronDown
          size={14}
          strokeWidth={1.7}
          className={cn("transition-transform duration-200", isOpen && "rotate-180")}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.form
            key="promo-form"
            onSubmit={handleApplyPromo}
            noValidate
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="flex items-start gap-2 pt-3">
              <TextField
                id={inputId}
                className="min-w-0 flex-1"
                appearance="outline"
                size="sm"
                placeholder={t("promo.placeholder")}
                aria-label={t("promo.title")}
                inputClassName="uppercase tracking-[1px] placeholder:normal-case placeholder:tracking-normal"
                value={promoCode}
                onValueChange={setPromoCode}
                error={promoError ?? undefined}
              />
              <ActionButton type="submit" variant="dialog" size="sm" className="shrink-0">
                {t("promo.apply")}
              </ActionButton>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

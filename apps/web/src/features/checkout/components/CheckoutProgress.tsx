"use client";

import React from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { CHECKOUT_STEPS, type CheckoutStep } from "../types/checkout.types";

const EASE = [0.22, 1, 0.36, 1] as const;

interface CheckoutProgressProps {
  step: CheckoutStep;
  maxStepIndex: number;
  onStepChange: (step: CheckoutStep) => void;
}

/**
 * Thanh tiến trình 3 bước tinh gọn trên 1 hàng:
 * [1 Giao hàng] ——— [2 Thanh toán] ——— [3 Xác nhận]
 */
export function CheckoutProgress({ step, maxStepIndex, onStepChange }: CheckoutProgressProps) {
  const t = useTranslations("CheckoutPage.steps");
  const activeIndex = CHECKOUT_STEPS.indexOf(step);

  return (
    <nav aria-label={t("label")} className="mb-5 sm:mb-6">
      <ol className="flex items-center gap-2 sm:gap-3">
        {CHECKOUT_STEPS.map((key, index) => {
          const isActive = index === activeIndex;
          const isDone = !isActive && index < maxStepIndex;
          const isReachable = index <= maxStepIndex;
          const isLast = index === CHECKOUT_STEPS.length - 1;

          return (
            <React.Fragment key={key}>
              <li className="shrink-0">
                <button
                  type="button"
                  onClick={() => onStepChange(key)}
                  disabled={!isReachable}
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "group flex items-center gap-2 py-1 text-left outline-none disabled:cursor-not-allowed",
                    isReachable && !isActive && "cursor-pointer"
                  )}
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums transition-colors duration-200",
                      "group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-(--ring)",
                      isActive
                        ? "border-(--primary-color) bg-(--primary-color) text-white"
                        : isDone
                          ? "border-(--primary-color) bg-(--bg-card) text-(--primary-ink) group-hover:bg-(--primary-color)/8"
                          : "border-(--border) bg-(--bg-card) text-(--text-light)"
                    )}
                  >
                    {isDone ? <Check size={13} strokeWidth={2.5} aria-hidden="true" /> : index + 1}
                  </span>

                  <span
                    className={cn(
                      "text-[13px] font-semibold transition-colors duration-200",
                      isActive ? "inline" : "hidden sm:inline",
                      isActive
                        ? "text-(--primary-ink)"
                        : isReachable
                          ? "text-(--text-main) group-hover:text-(--primary-ink)"
                          : "text-(--text-light)"
                    )}
                  >
                    {t(key)}
                  </span>
                </button>
              </li>

              {!isLast ? (
                <li aria-hidden="true" className="relative h-px min-w-4 flex-1 bg-(--border)">
                  <motion.span
                    className="absolute inset-0 origin-left bg-(--primary-color)"
                    initial={false}
                    animate={{ scaleX: index < activeIndex ? 1 : 0 }}
                    transition={{ duration: 0.45, ease: EASE }}
                  />
                </li>
              ) : null}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
export default CheckoutProgress;

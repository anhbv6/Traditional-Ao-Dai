"use client";

import React from "react";
import { ArrowLeft } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { TailoringLoopIllustration } from "./TailoringLoopIllustration";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Trang 404 tối giản theo bố cục 2 cột ngang:
 * - Cột trái: mã 404 nhỏ, tiêu đề ngắn gọn, 1 dòng giải thích vừa đủ và lối quay về gọn gàng.
 * - Cột phải: minh họa động khung thêu gỗ + mũi kim khâu vòng tròn mang bản sắc tiệm may Thiên Canh.
 */
export function NotFoundView() {
  const t = useTranslations("Common.notFound");
  const reduceMotion = Boolean(useReducedMotion());

  const reveal = (delay: number) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.25 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: EASE },
        };

  return (
    <div className="mx-auto grid max-w-4xl items-center gap-10 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,380px)] md:gap-12 md:py-16 lg:gap-16">
      <div className="order-2 flex flex-col items-center text-center md:order-1 md:items-start md:text-left">
        <motion.p
          {...reveal(0.05)}
          className="font-[family-name:var(--font-playfair)] text-6xl font-semibold leading-none tracking-[-0.02em] text-(--primary-ink) sm:text-7xl lg:text-[5.5rem]"
        >
          {t("eyebrow")}
        </motion.p>

        <motion.h1
          {...reveal(0.12)}
          className="mt-4 font-[family-name:var(--font-playfair)] text-2xl font-semibold leading-[1.22] tracking-[-0.01em] text-(--text-main) sm:text-[1.875rem]"
        >
          {t("title")}
        </motion.h1>

        <motion.p
          {...reveal(0.2)}
          className="mt-3.5 max-w-sm text-sm leading-6 text-(--text-light)"
        >
          {t("description")}
        </motion.p>

        <motion.div
          {...reveal(0.28)}
          className="mt-7 flex flex-wrap items-center justify-center gap-5 md:justify-start"
        >
          <Link
            href="/"
            className="group inline-flex items-center gap-2 text-sm font-semibold text-(--primary-ink) transition-opacity hover:opacity-80"
          >
            <ArrowLeft
              size={16}
              strokeWidth={1.8}
              className="transition-transform duration-300 group-hover:-translate-x-1"
            />
            <span>{t("home")}</span>
          </Link>

          <span aria-hidden="true" className="h-3.5 w-px bg-(--border)" />

          <Link
            href="/products"
            className="text-sm text-(--text-light) transition-colors hover:text-(--primary-ink)"
          >
            {t("shop")}
          </Link>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
        className="order-1 flex justify-center md:order-2 md:justify-end"
      >
        <TailoringLoopIllustration />
      </motion.div>
    </div>
  );
}

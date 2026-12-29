"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/routing";
import { ActionLink } from "./ActionLink";
import { EmptyStateLinks } from "./EmptyState";

const EASE = [0.22, 1, 0.36, 1] as const;

interface StatusScreenProps {
  /** Mã trạng thái hiển thị lớn (VD "404", "403") — chữ số "0" ở giữa được vẽ bằng vòng chỉ khâu tối giản */
  code: string;
  eyebrow?: string;
  title: string;
  description?: string;
  primaryAction: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  /** Gợi ý đi tiếp dạng chip (tùy chọn) */
  suggestions?: { title: string; links: { label: string; href: string }[] };
}

/**
 * Chữ số "0" tối giản kiểu nét mực / chỉ khâu thủ công:
 * - Vòng chỉ mảnh hình bầu dục tự vẽ nét rồi đung đưa rất khẽ, kèm mũi kim vắt ngang và sợi chỉ lướt chậm.
 * - Không đổ bóng màu, không hiệu ứng chói; tôn trọng `useReducedMotion`.
 */
function ThreadZeroMark({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 96 124"
      fill="none"
      aria-hidden="true"
      className="h-[0.84em] w-[0.66em] shrink-0 text-(--primary-ink)"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.75, delay: 0.15, ease: EASE }}
    >
      <motion.g
        style={{ transformOrigin: "48px 62px" }}
        animate={reduceMotion ? undefined : { rotate: [-1.8, 1.8, -1.8], y: [0, -2.5, 0] }}
        transition={{ duration: 5.6, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Vòng ngoài định hình chữ 0 bằng nét mảnh tinh gọn */}
        <motion.ellipse
          cx="48"
          cy="62"
          rx="32"
          ry="46"
          stroke="currentColor"
          strokeWidth="2.4"
          initial={{ pathLength: reduceMotion ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.15, delay: 0.15, ease: EASE }}
        />

        {/* Sợi chỉ lụa mảnh khâu dọc theo vòng trong */}
        <motion.ellipse
          cx="48"
          cy="62"
          rx="24"
          ry="37"
          stroke="var(--accent-color)"
          strokeOpacity="0.72"
          strokeWidth="1.25"
          strokeDasharray="5 5"
          animate={reduceMotion ? undefined : { strokeDashoffset: [0, -40] }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        />

        {/* Mũi kim may nhỏ vắt chéo qua sợi chỉ */}
        <path d="M26 88 L72 34" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <ellipse
          cx="69.5"
          cy="37"
          rx="2.2"
          ry="4.2"
          transform="rotate(40 69.5 37)"
          stroke="currentColor"
          strokeWidth="1.25"
          fill="var(--bg-main)"
        />
      </motion.g>
    </motion.svg>
  );
}

/**
 * Màn trạng thái dùng chung (404, 403…) theo hướng tối giản:
 * - Mã số Playfair tinh gọn với vòng chỉ khâu chuyển động nhẹ ở chữ số giữa.
 * - Tiêu đề ngắn gọn → mô tả 1 dòng → nút quay về chính (không lặp mã lỗi, không nhồi chip thừa).
 */
export function StatusScreen({
  code,
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryAction,
  suggestions,
}: StatusScreenProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const digits = code.split("");
  const middle = Math.floor(digits.length / 2);

  const reveal = (delay: number) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.25 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.65, delay, ease: EASE },
        };

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-12 text-center sm:py-20">
      <p
        aria-label={code}
        className="flex items-center gap-[0.08em] font-[family-name:var(--font-playfair)] text-[5.75rem] font-semibold leading-none tracking-[-0.02em] text-(--primary-ink) sm:text-[8rem]"
      >
        {digits.map((digit, index) =>
          index === middle ? (
            <ThreadZeroMark key={index} reduceMotion={reduceMotion} />
          ) : (
            <motion.span
              key={index}
              className="inline-block"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.06 + index * 0.08, ease: EASE }}
            >
              {digit}
            </motion.span>
          )
        )}
      </p>

      {eyebrow ? (
        <motion.p {...reveal(0.22)} className="mt-6 text-[11px] font-semibold uppercase tracking-[2.6px] text-(--accent-color)">
          {eyebrow}
        </motion.p>
      ) : null}

      <motion.h1
        {...reveal(0.28)}
        className="mt-5 font-[family-name:var(--font-playfair)] text-[1.5rem] font-semibold leading-tight text-(--text-main) sm:text-[2rem]"
      >
        {title}
      </motion.h1>

      {description ? (
        <motion.p {...reveal(0.35)} className="mt-2.5 max-w-sm text-[13.5px] leading-6 text-(--text-light) sm:text-sm">
          {description}
        </motion.p>
      ) : null}

      <motion.div {...reveal(0.42)} className="mt-7 flex flex-col items-center gap-3.5 sm:flex-row sm:gap-6">
        <ActionLink href={primaryAction.href} variant="confirm" size="md" icon={<ArrowRight />} iconPosition="end">
          {primaryAction.label}
        </ActionLink>
        {secondaryAction ? (
          <Link
            href={secondaryAction.href}
            className="border-b border-(--primary-color)/30 pb-0.5 text-[11px] font-semibold uppercase tracking-[1.5px] text-(--text-light) transition-colors hover:border-(--primary-color) hover:text-(--primary-ink)"
          >
            {secondaryAction.label}
          </Link>
        ) : null}
      </motion.div>

      {suggestions ? (
        <motion.div {...reveal(0.5)} className="mt-10 w-full">
          <EmptyStateLinks title={suggestions.title} links={suggestions.links} />
        </motion.div>
      ) : null}
    </div>
  );
}

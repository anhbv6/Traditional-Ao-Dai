"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ActionButton } from "./ActionButton";
import { ActionLink } from "./ActionLink";

const EASE = [0.22, 1, 0.36, 1] as const;

interface EmptyStateProps {
  icon?: LucideIcon;
  /** Minh họa tùy biến thay cho khung icon mặc định */
  visual?: React.ReactNode;
  /** Nhãn nhỏ phía trên tiêu đề (chỉ truyền khi trang chưa có tiêu đề tương ứng) */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Nhãn nút chính */
  action: string;
  /** Đích của nút chính */
  href?: string;
  /** Truyền vào thì nút chính thành <button> gọi hàm này (VD xoá bộ lọc) thay vì chuyển trang */
  onAction?: () => void;
  /** Link phụ dạng chữ gạch chân bên cạnh nút chính */
  secondaryAction?: { label: string; href: string };
  /** Nội dung mở rộng bên dưới nếu thực sự cần */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Trạng thái trống dùng chung (giỏ hàng, yêu thích, tìm kiếm không có kết quả…):
 * - Tinh gọn, không chèn đường trang trí thừa: minh họa / icon nhẹ → tiêu đề Playfair → mô tả ngắn → nút hành động.
 * - Tôn trọng cài đặt giảm chuyển động của hệ điều hành (`useReducedMotion`).
 */
export function EmptyState({
  icon: Icon,
  visual,
  eyebrow,
  title,
  description,
  action,
  href = "/products",
  onAction,
  secondaryAction,
  children,
  className,
}: EmptyStateProps) {
  const reduceMotion = Boolean(useReducedMotion());

  const reveal = (delay: number) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.25 } }
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: EASE },
        };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className={cn("mx-auto flex max-w-md flex-col items-center px-4 py-10 text-center sm:py-16", className)}
    >
      {visual ? (
        <div className="mb-5">{visual}</div>
      ) : Icon ? (
        <div className="relative mb-6 grid size-20 place-items-center sm:size-24">
          <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" fill="none" aria-hidden="true">
            <motion.path
              d="M50 4 L96 50 L50 96 L4 50 Z"
              stroke="var(--primary-color)"
              strokeOpacity="0.32"
              strokeWidth="1.2"
              initial={{ pathLength: reduceMotion ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.1, ease: EASE }}
            />
            <motion.path
              d="M50 18 L82 50 L50 82 L18 50 Z"
              stroke="var(--accent-color)"
              strokeOpacity="0.45"
              strokeWidth="1"
              initial={{ pathLength: reduceMotion ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.1, delay: 0.15, ease: EASE }}
            />
          </svg>
          <motion.div
            initial={{ opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: [0, -2.5, 0] }}
            transition={
              reduceMotion
                ? { duration: 0.3 }
                : {
                    opacity: { duration: 0.45, delay: 0.2 },
                    y: { duration: 4.2, repeat: Infinity, ease: "easeInOut" },
                  }
            }
            className="text-(--primary-ink)"
          >
            <Icon size={22} strokeWidth={1.35} />
          </motion.div>
        </div>
      ) : null}

      {eyebrow ? (
        <motion.p {...reveal(0.1)} className="mb-2 text-[11px] font-semibold uppercase tracking-[2.6px] text-(--accent-color)">
          {eyebrow}
        </motion.p>
      ) : null}

      <motion.h2
        {...reveal(0.15)}
        className="font-[family-name:var(--font-playfair)] text-[1.4rem] font-semibold leading-tight text-(--text-main) sm:text-[1.75rem]"
      >
        {title}
      </motion.h2>

      {description ? (
        <motion.p {...reveal(0.22)} className="mt-2.5 max-w-sm text-[13.5px] leading-6 text-(--text-light) sm:text-sm">
          {description}
        </motion.p>
      ) : null}

      <motion.div {...reveal(0.28)} className="mt-6 flex flex-col items-center gap-3.5 sm:flex-row sm:gap-5">
        {onAction ? (
          <ActionButton variant="confirm" size="md" icon={<ArrowRight />} iconPosition="end" onClick={onAction}>
            {action}
          </ActionButton>
        ) : (
          <ActionLink href={href} variant="confirm" size="md" icon={<ArrowRight />} iconPosition="end">
            {action}
          </ActionLink>
        )}
        {secondaryAction ? (
          <Link
            href={secondaryAction.href}
            className="border-b border-(--primary-color)/30 pb-0.5 text-[11px] font-semibold uppercase tracking-[1.5px] text-(--text-light) transition-colors hover:border-(--primary-color) hover:text-(--primary-ink)"
          >
            {secondaryAction.label}
          </Link>
        ) : null}
      </motion.div>

      {children ? (
        <motion.div {...reveal(0.38)} className="mt-10 w-full">
          {children}
        </motion.div>
      ) : null}
    </motion.div>
  );
}

interface EmptyStateLinksProps {
  title: string;
  links: { label: string; href: string }[];
}

/** Gợi ý đi tiếp dạng chip (đặt làm `children` của EmptyState khi thực sự cần) */
export function EmptyStateLinks({ title, links }: EmptyStateLinksProps) {
  return (
    <nav aria-label={title}>
      <p className="text-[11px] font-semibold uppercase tracking-[2.5px] text-(--text-light)">{title}</p>
      <ul className="mt-4 flex flex-wrap justify-center gap-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="inline-flex min-h-9 items-center border border-(--border) bg-(--bg-card) px-3.5 text-[13px] text-(--text-main) transition-colors hover:border-(--primary-color) hover:text-(--primary-ink)"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

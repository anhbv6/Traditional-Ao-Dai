import React from "react";
import { cn } from "@/lib/utils";

interface CheckoutStepCardProps {
  title?: string;
  description?: string;
  children: React.ReactNode;
  /** Hàng nút cuối khối: nút lùi bên trái, nút tiếp bên phải */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Khung một bước thanh toán:
 * - Tiêu đề đầu khối là tùy chọn để tránh lặp lại tên bước đã nằm ngay trên thanh tiến trình.
 * - Tách rạch ròi thân form (`bg-card`) và thanh hành động đáy (`bg-main/55`).
 */
export function CheckoutStepCard({ title, description, children, actions, className }: CheckoutStepCardProps) {
  return (
    <section className={cn("border border-(--border) bg-(--bg-card)", className)}>
      {title ? (
        <header className="border-b border-(--border) px-5 py-4 sm:px-6">
          <h2 className="font-[family-name:var(--font-playfair)] text-lg font-semibold leading-snug text-(--text-main)">
            {title}
          </h2>
          {description ? <p className="mt-0.5 text-[13px] leading-5 text-(--text-light)">{description}</p> : null}
        </header>
      ) : null}

      <div className="px-5 py-5 sm:px-6 sm:py-6">{children}</div>

      {actions ? (
        <footer className="flex flex-col-reverse gap-3 border-t border-(--border) bg-(--bg-main)/55 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          {actions}
        </footer>
      ) : null}
    </section>
  );
}
export default CheckoutStepCard;

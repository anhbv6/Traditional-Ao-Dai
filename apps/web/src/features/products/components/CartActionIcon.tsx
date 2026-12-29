"use client";

import { useState, type MouseEvent } from "react";
import { motion, MotionConfig } from "motion/react";
import { ShoppingBag } from "lucide-react";
import { AppTooltip } from "@/components/shared/AppTooltip";
import { cn } from "@/lib/utils";

interface CartActionIconProps {
  /** Trả về `true` khi thêm vào giỏ thành công để chạy hiệu ứng nảy & toả hạt */
  onAdd: () => boolean;
  label: string;
  disabled?: boolean;
  tone?: "onImage" | "onSurface";
  iconSize?: number;
  className?: string;
}

const BURST_COLOR = "var(--primary-color)";
const PARTICLES = Array.from({ length: 6 }, (_, i) => (i * Math.PI * 2) / 6 - Math.PI / 2);

/**
 * Nút icon thêm vào giỏ hàng gọn gàng không nền không viền, đồng bộ ngôn ngữ với `HeartToggle`.
 * - Rê chuột: phóng nhẹ êm ái.
 * - Bấm thêm thành công: nảy nhẹ kèm vòng sóng & 6 hạt nhỏ.
 */
export function CartActionIcon({
  onAdd,
  label,
  disabled = false,
  tone = "onImage",
  iconSize = 20,
  className,
}: CartActionIconProps) {
  const [burst, setBurst] = useState(0);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (disabled) return;
    if (onAdd()) {
      setBurst((value) => value + 1);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AppTooltip content={label}>
        <button
          type="button"
          onClick={handleClick}
          disabled={disabled}
          aria-label={label}
          className={cn(
            "group/cart relative grid size-9 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/80",
            disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer",
            className
          )}
        >
          {/* Vòng sóng + hạt nhẹ khi thêm vào giỏ thành công */}
          {burst > 0 ? (
            <span key={burst} aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
              <motion.span
                className="absolute size-6 rounded-full border"
                style={{ borderColor: BURST_COLOR }}
                initial={{ scale: 0.4, opacity: 0.85 }}
                animate={{ scale: 1.85, opacity: 0 }}
                transition={{ duration: 0.65, ease: "easeOut" }}
              />
              {PARTICLES.map((angle, i) => (
                <motion.span
                  key={i}
                  className="absolute size-1 rounded-full"
                  style={{ backgroundColor: i % 2 ? "var(--accent-color)" : BURST_COLOR }}
                  initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                  animate={{ x: Math.cos(angle) * 17, y: Math.sin(angle) * 17, scale: 0.3, opacity: 0 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                />
              ))}
            </span>
          ) : null}

          <motion.span
            key={`icon-${burst}`}
            className={cn(
              "relative grid place-items-center transition-transform duration-500 ease-out",
              !disabled && "group-hover/cart:scale-110"
            )}
            initial={false}
            animate={burst > 0 ? { scale: [1, 1.3, 0.9, 1.06, 1] } : { scale: 1 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
          >
            <ShoppingBag
              size={iconSize}
              strokeWidth={1.7}
              className={cn(
                "transition-colors duration-300 ease-out",
                tone === "onImage"
                  ? "text-white [filter:drop-shadow(0_1px_2px_rgba(0,0,0,0.45))]"
                  : "text-(--text-main)",
                !disabled && "group-hover/cart:text-(--accent-color)"
              )}
            />
          </motion.span>
        </button>
      </AppTooltip>
    </MotionConfig>
  );
}

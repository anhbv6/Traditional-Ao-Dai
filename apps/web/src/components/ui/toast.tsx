"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Toast as ToastPrimitive } from "@base-ui/react/toast"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  XIcon,
  CheckIcon,
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
  Undo2Icon,
} from "lucide-react"

const toast = ToastPrimitive.createToastManager()
const actionToast = ToastPrimitive.createToastManager()

/**
 * Thời gian hiển thị (ms). Đủ đọc 1–2 dòng rồi tự tắt; rê chuột vào vùng thông báo thì tạm dừng đếm.
 * - Thành công / thông tin / thao tác: ngắn. Lỗi: dài hơn để kịp đọc. Hoàn tác: đủ thời gian bấm.
 */
export const TOAST_DURATION = {
  success: 3500,
  info: 3500,
  warning: 4500,
  error: 5000,
  loading: 8000,
  undo: 5000,
} as const

/** Thời gian (ms) cho phép hoàn tác — dùng chung cho mọi thao tác có nút "Hoàn tác" */
export const UNDO_TIMEOUT = TOAST_DURATION.undo

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />
}

function resolveClassName<T>(
  className: string | ((state: T) => string | undefined) | undefined,
  state: T
): string | undefined {
  return typeof className === "function" ? className(state) : className
}

/**
 * Vùng hiện toast hệ thống (góc trên bên phải). Vị trí / bề rộng riêng của từng khu truyền qua `className` (xem AREA_CLASS):
 * - Storefront CÓ header dính: nằm ngay dưới header — `HeaderHeightSync` gắn `data-site-header` lên <html> và ghi chiều cao
 *   thật vào `--site-header-h`, nên không che logo / giỏ hàng / nút đăng nhập dù header đổi cao theo breakpoint.
 * - Trang KHÔNG có header (đăng nhập, 403…) và khu admin: sát góc trên như thông thường.
 */
function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      className={(state) =>
        cn(
          "pointer-events-none fixed inset-x-3 top-3 z-[9999] outline-none sm:left-auto sm:right-6 sm:top-5",
          resolveClassName(className, state)
        )
      }
      {...props}
    />
  )
}

/** Vùng hiện toast thao tác (giữa phía dưới, gọn thoáng — chỉ dùng ở storefront) */
function ActionToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Viewport
      data-slot="action-toast-viewport"
      className={(state) =>
        cn(
          "pointer-events-none fixed inset-x-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[9999] outline-none sm:inset-x-auto sm:bottom-7 sm:left-1/2 sm:w-[min(29rem,calc(100vw-2rem))] sm:-translate-x-1/2",
          resolveClassName(className, state)
        )
      }
      {...props}
    />
  )
}

function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      className={(state) =>
        cn(
          "group/toast pointer-events-auto absolute right-0 top-0 z-[calc(1000-var(--toast-index))] w-full origin-top overflow-hidden outline-none select-none",
          "[--gap:0.5rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*1+calc(var(--toast-index)*var(--gap)*1)+var(--toast-swipe-movement-y))] [--peek:0.65rem] [--scale:calc(max(0,1-(var(--toast-index)*0.08)))] [--shrink:calc(1-var(--scale))]",
          "h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+(var(--toast-index)*var(--peek))+(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_380ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms,height_150ms]",
          "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
          "data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
          "data-limited:opacity-0 data-starting-style:opacity-0 data-starting-style:[transform:translateY(-0.5rem)_scale(0.98)]",
          "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:opacity-0 [&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(-0.4rem)_scale(0.98)]",
          "data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
          "data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
          "data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
          "data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
          "data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
          "data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
          "data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
          "data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
          resolveClassName(className, state)
        )
      }
      {...props}
    />
  )
}

/** Thẻ thông báo thao tác neo đáy, xếp chồng hướng lên và trượt mượt từ dưới lên */
function ActionToast({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root
      data-slot="action-toast"
      className={(state) =>
        cn(
          "group/toast pointer-events-auto absolute inset-x-0 bottom-0 mx-auto z-[calc(1000-var(--toast-index))] w-fit max-w-full origin-bottom overflow-hidden outline-none select-none",
          "[--gap:0.5rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] [--peek:0.6rem] [--scale:calc(max(0,1-(var(--toast-index)*0.08)))] [--shrink:calc(1-var(--scale))]",
          "h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_380ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms,height_150ms]",
          "after:absolute after:bottom-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
          "data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
          "data-limited:opacity-0 data-starting-style:opacity-0 data-starting-style:[transform:translateY(0.75rem)_scale(0.97)]",
          "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:opacity-0 [&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(0.5rem)_scale(0.97)]",
          "data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
          "data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
          "data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
          "data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
          "data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
          "data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
          "data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
          "data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
          resolveClassName(className, state)
        )
      }
      {...props}
    />
  )
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={(state) =>
        cn("flex h-full items-start gap-3 overflow-hidden", resolveClassName(className, state))
      }
      {...props}
    />
  )
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={(state) =>
        cn("leading-5", resolveClassName(className, state))
      }
      {...props}
    />
  )
}

function ToastDescription({
  className,
  ...props
}: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={(state) =>
        cn("mt-0.5 text-[13px] leading-5", resolveClassName(className, state))
      }
      {...props}
    />
  )
}

/** Nút hành động trong toast (VD "Hoàn tác") — dạng chữ, không viền, để không giành chú ý với nội dung */
function ToastAction({ className, ...props }: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      className={(state) =>
        cn(
          "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 px-2 transition-colors",
          resolveClassName(className, state)
        )
      }
      {...props}
    />
  )
}

function ToastClose({
  className,
  children,
  render = <Button variant="ghost" size="icon-sm" />,
  ...props
}: ToastPrimitive.Close.Props) {
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label="Close toast"
      render={render}
      className={(state) =>
        cn(
          "relative size-7 shrink-0 transition-colors after:absolute after:-inset-1 after:content-['']",
          resolveClassName(className, state)
        )
      }
      {...props}
    >
      {children ?? (
        <XIcon className="size-3.5" aria-hidden="true" />
      )}
    </ToastPrimitive.Close>
  )
}

type ToastArea = "store" | "admin"

const TOAST_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  success: CircleCheckIcon,
  info: InfoIcon,
  warning: TriangleAlertIcon,
  error: OctagonXIcon,
  loading: Loader2Icon,
  undo: Undo2Icon,
}

/**
 * Màu theo loại thông báo, riêng cho từng khu:
 * - store: dùng 100% token CSS (`--primary-color`, `--primary-ink`, `--success`, `--sale-gold`, `--destructive`)
 *   nên tự động đồng bộ theo cả 7 chủ đề mùa (DEFAULT/SPRING/SUMMER/AUTUMN/WINTER/TET/CHRISTMAS) và Light/Dark.
 * - admin: đơn sắc — chỉ icon mang màu ngữ nghĩa (emerald / amber / rose), theo AGENTS.md §8.
 */
const TONES: Record<
  ToastArea,
  Record<string, { icon: string; stripe?: string; bar: string }>
> = {
  store: {
    success: { icon: "text-(--success)", stripe: "bg-(--success)", bar: "bg-(--success)/60" },
    info: { icon: "text-(--primary-ink)", stripe: "bg-(--primary-color)", bar: "bg-(--primary-color)/55" },
    warning: { icon: "text-(--sale-gold)", stripe: "bg-(--sale-gold)", bar: "bg-(--sale-gold)/60" },
    error: { icon: "text-(--destructive)", stripe: "bg-(--destructive)", bar: "bg-(--destructive)/60" },
    loading: { icon: "text-(--text-light)", stripe: "bg-(--border)", bar: "bg-(--border)" },
    undo: { icon: "text-(--primary-ink)", stripe: "bg-(--primary-color)", bar: "bg-(--primary-color)/60" },
  },
  admin: {
    success: { icon: "text-emerald-500", bar: "bg-emerald-400/70" },
    info: { icon: "text-blue-500", bar: "bg-blue-400/70" },
    warning: { icon: "text-amber-500", bar: "bg-amber-400/70" },
    error: { icon: "text-rose-500", bar: "bg-rose-400/70" },
    loading: { icon: "text-(--admin-toast-muted)", bar: "bg-(--admin-toast-muted)/40" },
    undo: { icon: "text-(--admin-toast-fg)", bar: "bg-(--admin-toast-fg)/45" },
  },
}

/**
 * Màu cho thông báo thao tác (giữa phía dưới storefront):
 * - Dùng chung bề mặt sáng/tối theo theme (`--bg-card`) và đường nhấn màu chủ đề theo mùa (`--primary-color`),
 *   icon không nền mang sắc ngữ nghĩa để gọn gàng và hài hòa với cả Light lẫn Dark.
 */
const ACTION_TONES: Record<string, { icon: string; stripe: string; bar: string }> = {
  success: { icon: "text-(--success)", stripe: "bg-(--primary-color)", bar: "bg-(--primary-color)/60" },
  info: { icon: "text-(--primary-ink)", stripe: "bg-(--primary-color)", bar: "bg-(--primary-color)/60" },
  warning: { icon: "text-(--sale-gold)", stripe: "bg-(--sale-gold)", bar: "bg-(--sale-gold)/60" },
  error: { icon: "text-(--destructive)", stripe: "bg-(--destructive)", bar: "bg-(--destructive)/60" },
  loading: { icon: "text-(--text-light)", stripe: "bg-(--border)", bar: "bg-(--border)" },
  undo: { icon: "text-(--primary-ink)", stripe: "bg-(--primary-color)", bar: "bg-(--primary-color)/60" },
}

/** Kiểu từng phần của thẻ thông báo hệ thống theo khu */
const AREA_CLASS: Record<
  ToastArea,
  { viewport: string; root: string; content: string; title: string; description: string; action: string; close: string }
> = {
  store: {
    viewport: "sm:w-[min(23rem,calc(100vw-2rem))] [html[data-site-header]_&]:top-[calc(var(--site-header-h)+0.75rem)]",
    root: "rounded-[4px] border border-(--border) bg-(--bg-card)/95 font-(family-name:--font-lora) text-(--text-main) shadow-[0_12px_32px_-14px_color-mix(in_oklab,var(--overlay)_24%,transparent)] backdrop-blur-md",
    content: "items-start gap-3 py-2.5 pl-4 pr-3",
    title: "text-[13.5px] font-medium leading-5 text-(--text-main)",
    description: "mt-0.5 text-xs leading-4.5 text-(--text-light)",
    action:
      "-ml-2 mt-1 h-7 self-start rounded-[3px] px-2 text-xs font-medium text-(--primary-ink) hover:bg-(--primary-color)/10",
    close: "-mr-1 -mt-0.5 size-6 rounded-[3px] text-(--text-light) hover:bg-(--bg-secondary) hover:text-(--text-main)",
  },
  admin: {
    viewport:
      "sm:left-1/2 sm:right-auto sm:top-4 sm:w-[min(26rem,calc(100vw-2rem))] sm:-translate-x-1/2 [html[data-site-header]_&]:top-[calc(var(--site-header-h)+1rem)]",
    root: "admin-shell admin-toast left-0 right-0 mx-auto w-fit max-w-full rounded-xl border font-[family-name:var(--font-admin)] sm:min-w-[17.5rem]",
    content: "items-start gap-2.5 px-3.5 py-2.5 pr-2.5",
    title: "text-[13.5px] font-medium leading-5 text-(--admin-toast-fg)",
    description: "mt-0.5 text-[12.5px] leading-[1.45] text-(--admin-toast-muted)",
    action:
      "-ml-1 mt-1.5 h-7 self-start rounded-md bg-(--admin-toast-action-bg) px-2 text-xs font-semibold text-(--admin-toast-action) hover:opacity-85",
    close:
      "-mr-0.5 -mt-0.5 size-6 rounded-md text-(--admin-toast-muted) hover:bg-(--admin-toast-hover) hover:text-(--admin-toast-fg)",
  },
}

/** Icon hình tròn đặc màu ngữ nghĩa cho thẻ thông báo tương phản cao khu quản trị */
function AdminToastIcon({ type }: { type: string | undefined }) {
  switch (type) {
    case "success":
      return (
        <span
          data-slot="toast-icon"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white"
        >
          <CheckIcon className="size-3 stroke-[2.8]" aria-hidden="true" />
        </span>
      )
    case "info":
      return (
        <span
          data-slot="toast-icon"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white"
        >
          <svg viewBox="0 0 12 12" className="size-3" fill="none" aria-hidden="true">
            <circle cx="6" cy="3.1" r="0.95" fill="currentColor" />
            <path d="M6 5.4V9.1" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
          </svg>
        </span>
      )
    case "warning":
      return (
        <span
          data-slot="toast-icon"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white"
        >
          <svg viewBox="0 0 12 12" className="size-3" fill="none" aria-hidden="true">
            <path d="M6 2.9V6.7" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
            <circle cx="6" cy="9.1" r="0.95" fill="currentColor" />
          </svg>
        </span>
      )
    case "error":
      return (
        <span
          data-slot="toast-icon"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white"
        >
          <XIcon className="size-3 stroke-[2.8]" aria-hidden="true" />
        </span>
      )
    case "loading":
      return (
        <span data-slot="toast-icon" className="flex h-5 shrink-0 items-center">
          <Loader2Icon className="size-[18px] animate-spin text-(--admin-toast-muted)" aria-hidden="true" />
        </span>
      )
    case "undo":
      return (
        <span
          data-slot="toast-icon"
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-(--admin-toast-fg) text-(--admin-toast-bg)"
        >
          <Undo2Icon className="size-3 stroke-[2.4]" aria-hidden="true" />
        </span>
      )
    default:
      return null
  }
}

function ToastIcon({ type, area }: { type: string | undefined; area: ToastArea }) {
  if (area === "admin") {
    return <AdminToastIcon type={type} />
  }
  const Icon = TOAST_ICONS[type ?? ""]
  const tone = TONES[area][type ?? ""]
  if (!Icon || !tone) return null
  const spin = type === "loading" && "animate-spin"

  return (
    <span data-slot="toast-icon" className="mt-0.5 flex shrink-0 items-center">
      <Icon className={cn("size-4", tone.icon, spin)} aria-hidden="true" />
    </span>
  )
}

function ToastList({ area }: { area: ToastArea }) {
  const { toasts } = ToastPrimitive.useToastManager()
  const styles = AREA_CLASS[area]

  return toasts.map((toastItem) => {
    const tone = TONES[area][toastItem.type ?? ""]
    return (
      <Toast
        key={toastItem.id}
        toast={toastItem}
        data-toast-type={toastItem.type ?? "info"}
        className={styles.root}
      >
        {/* Vạch nhấn mảnh bên trái cho thông báo hệ thống storefront */}
        {area === "store" && tone?.stripe ? (
          <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-[2.5px]", tone.stripe)} />
        ) : null}
        <ToastContent className={styles.content}>
          <ToastIcon type={toastItem.type} area={area} />
          <div className="flex min-w-0 flex-1 flex-col select-none">
            {toastItem.title && <ToastTitle className={styles.title} />}
            {toastItem.description && <ToastDescription className={styles.description} />}
            {toastItem.actionProps ? <ToastAction className={styles.action} /> : null}
          </div>
          <ToastClose className={styles.close} />
        </ToastContent>
        {tone && toastItem.timeout && toastItem.type === "undo" ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-x-0 bottom-0 h-0.5 origin-left [[data-slot=toast-viewport]:hover_&]:[animation-play-state:paused]",
              tone.bar
            )}
            style={{ animation: `progress-fill ${toastItem.timeout}ms linear reverse forwards` }}
          />
        ) : null}
      </Toast>
    )
  })
}

/**
 * Danh sách thông báo thao tác (giữa phía dưới storefront):
 * - Tự đổi nền, chữ, viền và sắc nhấn theo Light/Dark và chủ đề theo mùa (`--bg-card`, `--border`, `--primary-color`).
 * - Gọn gàng, vừa mắt (`min-w-[19.5rem]` trên desktop), icon không nền.
 */
function ActionToastList() {
  const { toasts } = ToastPrimitive.useToastManager()

  return toasts.map((toastItem) => {
    const Icon = TOAST_ICONS[toastItem.type ?? ""]
    const tone = ACTION_TONES[toastItem.type ?? "success"] ?? ACTION_TONES.info
    const spin = toastItem.type === "loading" && "animate-spin"

    return (
      <ActionToast
        key={toastItem.id}
        toast={toastItem}
        className="w-full rounded-[4px] border border-(--border) bg-(--bg-card)/95 font-(family-name:--font-lora) text-(--text-main) shadow-[0_12px_32px_-14px_color-mix(in_oklab,var(--overlay)_24%,transparent)] backdrop-blur-md sm:min-w-[19.5rem] sm:w-auto"
      >
        {/* Vạch màu chủ đề mùa / ngữ nghĩa bên trái */}
        <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-[2.5px]", tone.stripe)} />

        <ToastContent className="items-center gap-3 py-2.5 pl-4 pr-3">
          {Icon ? (
            <span data-slot="toast-icon" className="flex shrink-0 items-center">
              <Icon className={cn("size-4", tone.icon, spin)} aria-hidden="true" />
            </span>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col select-none">
            {toastItem.title && (
              <ToastTitle className="text-[13.5px] font-medium leading-5 text-(--text-main)" />
            )}
            {toastItem.description && (
              <ToastDescription className="mt-0.5 text-xs leading-4.5 text-(--text-light)" />
            )}
          </div>
          {toastItem.actionProps ? (
            <ToastAction className="h-7 rounded-[3px] px-2 text-xs font-medium text-(--primary-ink) hover:bg-(--primary-color)/10" />
          ) : null}
          <ToastClose className="-mr-1 size-6 rounded-[3px] text-(--text-light) hover:bg-(--bg-secondary) hover:text-(--text-main)" />
        </ToastContent>
        {toastItem.timeout && toastItem.type === "undo" ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-x-0 bottom-0 h-0.5 origin-left [[data-slot=action-toast-viewport]:hover_&]:[animation-play-state:paused]",
              tone.bar
            )}
            style={{ animation: `progress-fill ${toastItem.timeout}ms linear reverse forwards` }}
          />
        ) : null}
      </ActionToast>
    )
  })
}

/** Khu quản trị: `/admin` hoặc `/<locale>/admin/...` */
const ADMIN_PATH = /^\/(?:[a-z]{2}\/)?admin(?:\/|$)/

const isAdminRoute = () => typeof window !== "undefined" && ADMIN_PATH.test(window.location.pathname)

function Toaster({
  children,
  toastManager = toast,
  ...props
}: ToastPrimitive.Provider.Props) {
  // Toast gắn vào <body> qua portal (nằm ngoài khung .admin-shell) nên chọn kiểu theo đường dẫn hiện tại
  const area: ToastArea = ADMIN_PATH.test(usePathname() ?? "") ? "admin" : "store"

  return (
    <ToastProvider toastManager={toastManager} {...props}>
      {children}
      <ToastPortal>
        <ToastViewport className={AREA_CLASS[area].viewport}>
          <ToastList area={area} />
        </ToastViewport>
      </ToastPortal>
      {area === "store" ? (
        <ToastProvider toastManager={actionToast}>
          <ToastPortal>
            <ActionToastViewport>
              <ActionToastList />
            </ActionToastViewport>
          </ToastPortal>
        </ToastProvider>
      ) : null}
    </ToastProvider>
  )
}

const createToastManager = ToastPrimitive.createToastManager
const useToastManager = ToastPrimitive.useToastManager

export interface UndoToastOptions {
  /** Nội dung chính, VD "Đã xóa “Áo dài Hoa Sen” khỏi giỏ hàng" */
  title: string
  description?: string
  /** Chữ trên nút — truyền nhãn đã dịch (VD t("actions.undo")) */
  actionLabel: string
  /** Khôi phục lại trạng thái trước thao tác */
  onUndo: () => void
  timeout?: number
}

export type ActionToastType = Exclude<keyof typeof TOAST_DURATION, "undo" | "loading">

interface ShowToast {
  (message: string, description?: string): string
  success: (message: string, description?: string) => string
  error: (message: string, description?: string) => string
  info: (message: string, description?: string) => string
  warning: (message: string, description?: string) => string
  loading: (message: string, description?: string) => string
  /**
   * Thông báo phản hồi thao tác trực tiếp của khách ở storefront (thêm vào giỏ, yêu thích, bình luận…).
   * Hiện ở giữa phía dưới màn hình; trong khu admin tự định tuyến về góc trên phải như thường lệ.
   */
  action: (message: string, description?: string, type?: ActionToastType) => string
  /**
   * Thông báo kèm nút "Hoàn tác" cho thao tác đảo ngược được (xóa khỏi giỏ, bỏ yêu thích, đánh dấu đã đọc…).
   * Hiện ở giữa phía dưới ở storefront; bấm "Hoàn tác" -> gọi `onUndo` rồi đóng thông báo.
   */
  undo: (options: UndoToastOptions) => string
  /** Đóng một thông báo theo id */
  dismiss: (id: string) => void
}

const addToast = (type: Exclude<keyof typeof TOAST_DURATION, "undo">) => (message: string, description?: string) =>
  toast.add({ title: message, description, type, timeout: TOAST_DURATION[type] })

const addActionToast = (message: string, description?: string, type: ActionToastType = "success") => {
  const manager = isAdminRoute() ? toast : actionToast
  return manager.add({ title: message, description, type, timeout: TOAST_DURATION[type] })
}

export const showToast: ShowToast = Object.assign(addToast("info"), {
  success: addToast("success"),
  error: addToast("error"),
  info: addToast("info"),
  warning: addToast("warning"),
  loading: addToast("loading"),
  action: addActionToast,
  undo: ({ title, description, actionLabel, onUndo, timeout = TOAST_DURATION.undo }: UndoToastOptions) => {
    const manager = isAdminRoute() ? toast : actionToast
    // Gán id trước để nút hoàn tác đóng đúng thông báo của nó
    const id = `undo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    return manager.add({
      id,
      title,
      description,
      type: "undo",
      timeout,
      priority: "high",
      actionProps: {
        children: (
          <>
            <Undo2Icon className="size-3.5" aria-hidden="true" />
            {actionLabel}
          </>
        ),
        onClick: () => {
          onUndo()
          manager.close(id)
        },
      },
    })
  },
  dismiss: (id: string) => {
    toast.close(id)
    actionToast.close(id)
  },
})

export {
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  actionToast,
  useToastManager,
}

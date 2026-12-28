"use client";

import { useState, type ReactElement, type ReactNode, type RefObject } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { CircleCheck, Info, OctagonAlert, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ActionButton, type ActionColors } from "./ActionButton";

/* ============================================================================
 * KIỂU DỮ LIỆU
 * ========================================================================== */

/** Ngữ cảnh của hộp thoại — quyết định icon đầu và màu nút xác nhận */
export type AppDialogTone = "default" | "info" | "success" | "warning" | "danger";

/** Bề rộng trên desktop. Mobile (< sm) luôn là bottom sheet tràn ngang. */
export type AppDialogSize = "sm" | "md" | "lg" | "xl" | "auto" | "full";

export interface AppDialogAction {
  /** Chữ trên nút — bỏ trống thì dùng nhãn mặc định đã dịch (Xác nhận / Huỷ) */
  label?: ReactNode;
  /**
   * Xử lý khi bấm. Trả về Promise → nút tự hiện loading, khoá đóng hộp thoại cho tới khi xong.
   * Xong (không lỗi) thì tự đóng; trả về `false` hoặc ném lỗi thì GIỮ hộp thoại mở (tự báo lỗi bằng useNotify bên trong).
   */
  onClick?: () => unknown | Promise<unknown>;
  /** Loading do bên ngoài điều khiển (VD form React Hook Form đang submit) */
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  /** id của <form> trong thân hộp thoại → nút thành type="submit" cho form đó (Enter trong ô nhập cũng submit) */
  form?: string;
}

export interface AppDialogProps {
  /* ---------- Trạng thái ---------- */
  /** Controlled: mở / đóng từ bên ngoài */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Uncontrolled: trạng thái ban đầu */
  defaultOpen?: boolean;
  /** Phần tử mở hộp thoại (uncontrolled) — truyền 1 element (VD <ActionButton />), Base UI gắn sự kiện + aria */
  trigger?: ReactElement;

  /* ---------- Nội dung ---------- */
  title: ReactNode;
  description?: ReactNode;
  /** Dòng chữ nhỏ viết hoa phía trên tiêu đề (VD mã vải, xuất xứ) */
  eyebrow?: ReactNode;
  tone?: AppDialogTone;
  /** Icon riêng thay icon theo `tone` (truyền `null` để ẩn) */
  icon?: LucideIcon | null;
  children?: ReactNode;

  /* ---------- Hành động ---------- */
  /** Nút xác nhận (chính) */
  confirm?: AppDialogAction;
  /** Nút huỷ — `false` để ẩn. Mặc định hiện khi có `confirm` */
  cancel?: AppDialogAction | false;
  /** Footer tự dựng — thay hoàn toàn cặp nút confirm / cancel */
  footer?: ReactNode;

  /* ---------- Hành vi ---------- */
  size?: AppDialogSize;
  /** false: không đóng bằng Esc / bấm ra ngoài / nút X (VD đang thanh toán) */
  dismissible?: boolean;
  /** Hiện nút X ở góc (mặc định theo `dismissible`) */
  showCloseButton?: boolean;
  /** Phần tử nhận focus khi mở (mặc định: phần tử tương tác đầu tiên) */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Gọi sau khi hiệu ứng đóng chạy xong — nơi an toàn để reset form */
  onClosed?: () => void;

  /* ---------- Tuỳ biến ---------- */
  className?: string;
  bodyClassName?: string;
}

/* ============================================================================
 * CẤU HÌNH GIAO DIỆN
 * ========================================================================== */

const SIZE_CLASS: Record<AppDialogSize, string> = {
  sm: "sm:w-[min(420px,calc(100vw-2rem))]",
  md: "sm:w-[min(520px,calc(100vw-2rem))]",
  lg: "sm:w-[min(680px,calc(100vw-2rem))]",
  xl: "sm:w-[min(880px,calc(100vw-2rem))]",
  auto: "sm:w-max sm:min-w-[min(520px,calc(100vw-4rem))] sm:max-w-[calc(100vw-4rem)] lg:max-w-[calc(100vw-5rem)]",
  full: "sm:h-[calc(100svh-4rem)] sm:w-[calc(100vw-4rem)]",
};

const TONE_ICON: Record<AppDialogTone, LucideIcon | null> = {
  default: null,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: OctagonAlert,
};

/** Màu icon theo tone dùng token trong globals.css để tương thích dark mode & theo mùa */
const TONE_ICON_BOX: Record<AppDialogTone, string> = {
  default: "border-(--border) bg-(--bg-secondary)/70 text-(--primary-ink)",
  info: "border-(--primary-color)/20 bg-(--primary-color)/8 text-(--primary-ink)",
  success: "border-(--success)/25 bg-(--success)/10 text-(--success)",
  warning: "border-(--sale-gold)/30 bg-(--sale-gold)/10 text-(--sale-gold)",
  danger: "border-(--danger)/25 bg-(--danger)/10 text-(--danger)",
};

/** Nút xác nhận của tone danger: đỏ cảnh báo theo token */
const DANGER_COLORS: ActionColors = { bg: "var(--danger)", text: "#FFFFFF", border: "var(--danger)" };

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

/* ============================================================================
 * COMPONENT
 * ========================================================================== */

/**
 * Hộp thoại dùng chung toàn storefront (xác nhận, form ngắn, thông báo, nội dung dài…).
 *
 * Giao diện tối giản theo ngôn ngữ biên tập của Thiên Canh: khung nền thẻ kem viền mảnh,
 * tiêu đề Playfair gọn gàng, ngăn cách nhẹ giữa đầu / thân / chân bằng đường kẻ mảnh,
 * nút hành động dùng ActionButton chung. Mobile tự thành bottom sheet trượt từ dưới lên.
 */
export function AppDialog({
  open: openProp,
  onOpenChange,
  defaultOpen = false,
  trigger,
  title,
  description,
  eyebrow,
  tone = "default",
  icon,
  children,
  confirm,
  cancel,
  footer,
  size = "md",
  dismissible = true,
  showCloseButton,
  initialFocus,
  onClosed,
  className,
  bodyClassName,
}: AppDialogProps) {
  const t = useTranslations("Common.dialog");
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [pending, setPending] = useState(false);

  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : internalOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const busy = pending || Boolean(confirm?.loading);
  const canDismiss = dismissible && !busy;
  const Icon = icon === undefined ? TONE_ICON[tone] : icon;
  const showClose = (showCloseButton ?? dismissible) && !busy;
  const cancelAction = cancel === false ? null : confirm || cancel ? (cancel ?? {}) : null;
  const hasFooter = Boolean(footer) || Boolean(confirm) || Boolean(cancelAction);
  const hasBody = Boolean(children);

  const handleOpenChange = (next: boolean, details: DialogPrimitive.Root.ChangeEventDetails) => {
    if (!next && !canDismiss) {
      details.cancel();
      return;
    }
    setOpen(next);
  };

  const handleConfirm = async () => {
    if (!confirm?.onClick) return;
    setPending(true);
    try {
      const result = await confirm.onClick();
      if (result !== false) setOpen(false);
    } catch {
      /* Giữ hộp thoại mở — phía gọi tự báo lỗi (useNotify) trong onClick */
    } finally {
      setPending(false);
    }
  };

  const handleCancel = async () => {
    if (cancelAction && cancelAction.onClick) await cancelAction.onClick();
    setOpen(false);
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={handleOpenChange}
      disablePointerDismissal={!canDismiss}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) onClosed?.();
      }}
    >
      {trigger ? <DialogPrimitive.Trigger render={trigger} /> : null}

      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-(--overlay)/40 backdrop-blur-[2px] transition-opacity duration-200",
            EASE,
            "data-ending-style:opacity-0 data-starting-style:opacity-0",
          )}
        />

        <DialogPrimitive.Popup
          data-lenis-prevent
          initialFocus={initialFocus}
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden rounded-t-[8px] border border-(--border) bg-(--bg-card) font-(family-name:--font-lora) text-(--text-main) outline-none sm:rounded-[4px]",
            "shadow-[0_20px_50px_-20px_rgba(31,10,16,0.28)]",
            "transition-[opacity,translate,scale] duration-200",
            EASE,
            /* Mobile: bottom sheet trượt từ dưới lên */
            "inset-x-0 bottom-0 max-h-[92svh] data-starting-style:translate-y-full data-ending-style:translate-y-full",
            /* Desktop: giữa màn hình, hiện mờ + phóng nhẹ */
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100svh-4rem)] sm:-translate-x-1/2 sm:-translate-y-1/2",
            "sm:data-starting-style:translate-y-[calc(-50%+10px)] sm:data-starting-style:scale-[0.98] sm:data-starting-style:opacity-0",
            "sm:data-ending-style:translate-y-[calc(-50%+6px)] sm:data-ending-style:scale-[0.99] sm:data-ending-style:opacity-0",
            SIZE_CLASS[size],
            className,
          )}
        >
          {/* Tay nắm của bottom sheet (chỉ mobile) */}
          <span aria-hidden="true" className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-(--border) sm:hidden" />

          {/* ---------- Header ---------- */}
          <header
            className={cn(
              "relative flex shrink-0 items-start gap-3.5 px-5 pt-5 sm:px-6 sm:pt-6",
              hasBody ? "pb-3" : "pb-5",
              showClose && "pr-12 sm:pr-14",
            )}
          >
            {Icon ? (
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 grid size-9 shrink-0 place-items-center rounded-[3px] border",
                  TONE_ICON_BOX[tone],
                )}
              >
                <Icon size={17} strokeWidth={1.7} />
              </span>
            ) : null}

            <div className="min-w-0 flex-1">
              {eyebrow ? (
                <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.12em] text-(--text-light)">
                  {eyebrow}
                </p>
              ) : null}
              <DialogPrimitive.Title className="font-(family-name:--font-playfair) text-lg font-semibold leading-snug text-(--text-main) sm:text-[1.25rem]">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm leading-6 text-(--text-light)">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>

            {showClose ? (
              <DialogPrimitive.Close
                aria-label={t("close")}
                className="absolute right-3.5 top-3.5 grid size-8 cursor-pointer place-items-center rounded-[3px] text-(--text-light) transition-colors duration-200 hover:bg-(--bg-secondary) hover:text-(--text-main) sm:right-4 sm:top-4"
              >
                <X size={16} strokeWidth={1.7} />
              </DialogPrimitive.Close>
            ) : null}
          </header>

          {/* ---------- Thân: tự cuộn khi dài ---------- */}
          {hasBody ? (
            <div
              data-lenis-prevent
              className={cn(
                "scrollbar-brand min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-3 text-sm leading-6 sm:px-6",
                !hasFooter && "pb-6",
                size === "full" && "sm:flex-1",
                bodyClassName,
              )}
            >
              {children}
            </div>
          ) : null}

          {/* ---------- Footer ---------- */}
          {hasFooter ? (
            <footer className="flex shrink-0 flex-col-reverse gap-2.5 px-5 pb-5 pt-3 sm:flex-row sm:items-center sm:justify-end sm:px-6 sm:pb-6 sm:pt-4">
              {footer ?? (
                <>
                  {cancelAction ? (
                    <ActionButton
                      type="button"
                      variant="cancel"
                      size="sm"
                      onClick={handleCancel}
                      disabled={busy || cancelAction.disabled}
                      icon={cancelAction.icon}
                      className="w-full sm:w-auto"
                    >
                      {cancelAction.label ?? t("cancel")}
                    </ActionButton>
                  ) : null}
                  {confirm ? (
                    <ActionButton
                      type={confirm.form ? "submit" : "button"}
                      form={confirm.form}
                      variant={tone === "danger" ? "custom" : "confirm"}
                      colors={tone === "danger" ? DANGER_COLORS : undefined}
                      size="sm"
                      onClick={confirm.form ? undefined : handleConfirm}
                      loading={busy}
                      disabled={confirm.disabled}
                      icon={confirm.icon}
                      className="w-full sm:w-auto"
                    >
                      {confirm.label ?? t("confirm")}
                    </ActionButton>
                  ) : null}
                </>
              )}
            </footer>
          ) : null}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

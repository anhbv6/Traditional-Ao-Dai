"use client";

import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AdminUserMenu } from "./AdminUserMenu";
import { type AdminUserMenuProps } from "../types/header.types";

interface AdminRightRailContextValue {
  slotElement: HTMLDivElement | null;
  setSlotElement: (element: HTMLDivElement | null) => void;
}

const AdminRightRailContext = createContext<AdminRightRailContextValue | null>(null);

const XL_MEDIA_QUERY = "(min-width: 1280px)";

function subscribeXlMedia(onStoreChange: () => void) {
  const media = window.matchMedia(XL_MEDIA_QUERY);
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function getXlSnapshot() {
  return window.matchMedia(XL_MEDIA_QUERY).matches;
}

function getXlServerSnapshot() {
  return false;
}

/** Provider đặt ở AdminLayout để các màn hình đẩy thẻ phụ (VD: Phương thức đang bật, Cấu hình) vào cột phải */
export function AdminRightRailProvider({ children }: { children: ReactNode }) {
  const [slotElement, setSlotElement] = useState<HTMLDivElement | null>(null);
  return (
    <AdminRightRailContext.Provider value={{ slotElement, setSlotElement }}>
      {children}
    </AdminRightRailContext.Provider>
  );
}

/**
 * Cột phải của khu quản trị (từ `xl`), ghim theo chiều cao màn hình như AdminSidebar:
 * khối tài khoản ở góc trên, bên dưới là khe nhận thẻ phụ của màn hình đang mở (trước đây là thẻ Lịch).
 */
export function AdminRightRail(props: Omit<AdminUserMenuProps, "variant">) {
  const context = useContext(AdminRightRailContext);

  return (
    <aside className="sticky top-0 hidden h-screen w-[380px] shrink-0 flex-col gap-3 p-3 pl-0 xl:flex 2xl:w-[400px]">
      <AdminUserMenu variant="corner" {...props} />
      <div
        ref={context?.setSlotElement}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-20 [scrollbar-width:thin]"
      />
    </aside>
  );
}

/** Kiểm tra cột phải `AdminRightRail` có đang hiện (`>= xl`) và sẵn sàng nhận portal hay không */
export function useIsAdminRightRailActive() {
  const context = useContext(AdminRightRailContext);
  const isXl = useSyncExternalStore(subscribeXlMedia, getXlSnapshot, getXlServerSnapshot);
  return isXl && Boolean(context?.slotElement);
}

/**
 * Đưa thẻ phụ (tổng quan, cấu hình nhanh, Phương thức đang bật…) lên cột phải `AdminRightRail` khi màn `>= xl`.
 * Trên màn nhỏ hơn `< xl` (nơi cột phải ẩn), tự động render tại chỗ trong nội dung trang.
 */
export function AdminRightRailSlot({ children }: { children: ReactNode }) {
  const context = useContext(AdminRightRailContext);
  const isXl = useSyncExternalStore(subscribeXlMedia, getXlSnapshot, getXlServerSnapshot);

  if (isXl && context?.slotElement) {
    return createPortal(children, context.slotElement);
  }

  return <>{children}</>;
}

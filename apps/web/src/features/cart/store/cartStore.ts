"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { type ActiveDiscount, type CartItem, type NewCartItem } from "../types/cart.types";
import { clampQuantity } from "../utils/pricing";

interface CartState {
  items: CartItem[];
  /** Danh sách id các dòng đang được tick chọn để thanh toán */
  selectedIds: string[];
  discount: ActiveDiscount | null;

  addItem: (item: NewCartItem) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  /** Xóa nhiều dòng cùng lúc (dùng sau khi đặt hàng thành công hoặc dọn hàng hết kho) */
  removeItems: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  setSelectedIds: (ids: string[]) => void;
  /** Khôi phục dòng vừa xóa về đúng vị trí cũ (hoàn tác) */
  restoreItem: (item: CartItem, index: number, selected?: boolean) => void;
  /** Khôi phục toàn bộ giỏ (hoàn tác "Xóa giỏ hàng") */
  restoreSnapshot: (items: CartItem[], discount: ActiveDiscount | null, selectedIds?: string[]) => void;
  applyDiscount: (discount: ActiveDiscount | null) => void;
  clear: () => void;
}

/** Số đo khác nhau là hai sản phẩm may đo khác nhau -> phải là hai dòng riêng */
const buildCartItemId = ({ slug, size, color, measurements }: NewCartItem) => {
  const measureKey = measurements
    ? Object.keys(measurements)
        .sort()
        .map((key) => `${key}:${measurements[key]}`)
        .join(",")
    : "";
  return [slug, size, color ?? "", measureKey].join("__");
};

/**
 * Giỏ hàng — NGUỒN DỮ LIỆU DUY NHẤT cho mini-cart (header), trang giỏ hàng và checkout.
 * Lưu localStorage qua zustand/persist. `selectedIds` giữ danh sách dòng được tick để chỉ những món đã chọn mới đi thanh toán.
 * `skipHydration` + `rehydrateCart()` gọi ở AppProviders để tránh lệch hydration giữa server và client.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      selectedIds: [],
      discount: null,

      addItem: (item) =>
        set((state) => {
          const id = buildCartItemId(item);
          const quantity = clampQuantity(item.quantity ?? 1);
          const existing = state.items.find((cartItem) => cartItem.id === id);
          const selectedIds = state.selectedIds.includes(id) ? state.selectedIds : [...state.selectedIds, id];

          if (existing) {
            return {
              items: state.items.map((cartItem) =>
                cartItem.id === id ? { ...cartItem, quantity: clampQuantity(cartItem.quantity + quantity) } : cartItem
              ),
              selectedIds,
            };
          }

          return { items: [...state.items, { ...item, id, quantity }], selectedIds };
        }),

      updateQuantity: (id, quantity) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, quantity: clampQuantity(quantity) } : item
          ),
        })),

      // Giỏ trống thì gỡ luôn mã giảm giá (mã gắn với đơn, không gắn với khách)
      removeItem: (id) =>
        set((state) => {
          const items = state.items.filter((item) => item.id !== id);
          const selectedIds = state.selectedIds.filter((selectedId) => selectedId !== id);
          return { items, selectedIds, discount: items.length > 0 ? state.discount : null };
        }),

      removeItems: (ids) =>
        set((state) => {
          const removeSet = new Set(ids);
          const items = state.items.filter((item) => !removeSet.has(item.id));
          const selectedIds = state.selectedIds.filter((selectedId) => !removeSet.has(selectedId));
          return { items, selectedIds, discount: items.length > 0 ? state.discount : null };
        }),

      toggleSelect: (id) =>
        set((state) => {
          if (!state.items.some((item) => item.id === id)) return state;
          const exists = state.selectedIds.includes(id);
          return {
            selectedIds: exists
              ? state.selectedIds.filter((selectedId) => selectedId !== id)
              : [...state.selectedIds, id],
          };
        }),

      setSelectedIds: (ids) =>
        set((state) => {
          const validIds = new Set(state.items.map((item) => item.id));
          return { selectedIds: [...new Set(ids.filter((id) => validIds.has(id)))] };
        }),

      restoreItem: (item, index, selected = true) =>
        set((state) => {
          if (state.items.some((entry) => entry.id === item.id)) return state;
          const items = [...state.items];
          items.splice(Math.min(index, items.length), 0, item);
          const selectedIds =
            selected && !state.selectedIds.includes(item.id)
              ? [...state.selectedIds, item.id]
              : state.selectedIds;
          return { items, selectedIds };
        }),

      restoreSnapshot: (items, discount, selectedIds) =>
        set({
          items,
          discount,
          selectedIds: selectedIds ?? items.map((item) => item.id),
        }),

      applyDiscount: (discount) => set({ discount }),

      clear: () => set({ items: [], selectedIds: [], discount: null }),
    }),
    {
      name: "aodai-cart",
      version: 3,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<Pick<CartState, "items" | "selectedIds" | "discount">>;
        let items = Array.isArray(state.items) ? state.items : [];
        if (version < 2) {
          items = items.map((item) => ({ ...item, id: buildCartItemId(item) }));
        }
        const selectedIds =
          version < 3 || !Array.isArray(state.selectedIds)
            ? items.map((item) => item.id)
            : state.selectedIds.filter((id) => items.some((item) => item.id === id));
        return { items, selectedIds, discount: state.discount ?? null };
      },
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({ items: state.items, selectedIds: state.selectedIds, discount: state.discount }),
    }
  )
);

/** Nạp giỏ hàng từ localStorage (gọi 1 lần phía client) */
export function rehydrateCart() {
  try {
    localStorage.removeItem("cart_items");
  } catch {
    // Trình duyệt chặn storage -> bỏ qua
  }
  void useCartStore.persist.rehydrate();
}

/** true khi giỏ hàng đã nạp xong từ localStorage — dùng để tránh hiển thị "giỏ trống" chớp nhoáng */
export function useCartHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useCartStore.persist.onFinishHydration(onChange),
    () => useCartStore.persist.hasHydrated(),
    () => false
  );
}

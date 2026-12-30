import { customerQueryKey } from "@/features/auth";

/** Khóa React Query của đơn hàng (dạng mảng) */
export const ORDER_QUERY_KEYS = {
  track: (token: string) => ["orders", "track", token] as const,
  mine: (userId: string | undefined, status: string, page: number) => customerQueryKey(userId, "orders", "list", status, page),
  myOrder: (userId: string | undefined, orderCode: string) => customerQueryKey(userId, "orders", "detail", orderCode),
};

/** Số đơn mỗi trang ở màn "Đơn hàng của tôi" */
export const MY_ORDERS_PAGE_SIZE = 8;

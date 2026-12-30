"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { type CustomerOrderFilter } from "@repo/shared/orders";
import { useAuthStore } from "@/features/auth";
import { listMyOrdersApi } from "../api/orders.api";
import { MY_ORDERS_PAGE_SIZE, ORDER_QUERY_KEYS } from "../constants/orderQueryKeys";

/** Danh sách "Đơn hàng của tôi" — lọc theo nhóm trạng thái ở server, phân trang */
export function useMyOrders() {
  const userId = useAuthStore((state) => state.user?.id);
  const sessionLoading = useAuthStore((state) => state.isLoading);
  const [filter, setFilterState] = useState<CustomerOrderFilter>("ALL");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ORDER_QUERY_KEYS.mine(userId, filter, page),
    queryFn: () => listMyOrdersApi({ status: filter, page, limit: MY_ORDERS_PAGE_SIZE }),
    enabled: Boolean(userId),
    placeholderData: (previous, query) => query?.queryKey[1] === userId ? previous : undefined,
  });

  /** Đổi bộ lọc → về trang 1 (điều chỉnh trong event handler, không dùng effect) */
  const setFilter = (next: CustomerOrderFilter) => {
    setFilterState(next);
    setPage(1);
  };

  return {
    filter,
    setFilter,
    page,
    setPage,
    orders: userId ? query.data?.items ?? [] : [],
    meta: query.data?.meta,
    isLoading: sessionLoading || query.isLoading,
    needsSignIn: !sessionLoading && !userId,
    isError: query.isError,
    refetch: query.refetch,
  };
}

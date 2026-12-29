import { apiClient } from "@/lib/api-client";
import type { AfterSalesRequestPayload, AfterSalesRequestResult } from "../types/afterSales.types";

interface ApiData<T> {
  data: T;
  message?: string;
}

/** Gửi yêu cầu hậu mãi (sửa đồ / đổi / trả / bảo hành) về API thật — xác minh bằng mã đơn + SĐT/email */
export const submitAfterSalesRequestApi = async (payload: AfterSalesRequestPayload): Promise<AfterSalesRequestResult> =>
  (await apiClient.post<ApiData<AfterSalesRequestResult>>("/api/orders/after-sales", payload, { skipAuth: true })).data;

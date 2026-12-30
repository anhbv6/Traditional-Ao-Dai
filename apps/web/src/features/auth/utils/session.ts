import type { StorefrontSessionDto } from '@repo/shared';
import { useAuthStore } from '../store/authStore';

/** Thiết lập phiên storefront bằng dữ liệu đã được API xác thực. */
export function establishCustomerSession(session: StorefrontSessionDto) {
  useAuthStore.getState().setAuthenticated(session, true);
}

/** Tiền tố chung để truy vấn và xóa bộ nhớ đệm của từng tài khoản. */
export function customerQueryKey<T extends readonly unknown[]>(userId: string | undefined, ...parts: T) {
  return ['storefront-account', userId, ...parts] as const;
}

'use client';

import { useState } from 'react';
import { useNotify } from '@/hooks/useNotify';
import { useRouter } from '@/i18n/routing';
import { logoutApi } from '../api/auth.api';
import { useAuthStore } from '../store/authStore';

/**
 * Đăng xuất khách hàng: Backend xóa phiên + cookie; client xóa trạng thái trong bộ nhớ rồi về trang đăng nhập.
 * @param beforeRedirect Việc bổ sung trước khi chuyển trang (ví dụ đăng xuất luôn phiên admin ở storefront)
 */
export function useCustomerLogout(beforeRedirect?: () => Promise<void> | void) {
  const router = useRouter();
  const notify = useNotify();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const logout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutApi();
      useAuthStore.getState().logout();
      try {
        await beforeRedirect?.();
      } finally {
        router.replace('/login');
        router.refresh();
      }
    } catch (error) {
      notify.error(error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return { logout, isLoggingOut };
}

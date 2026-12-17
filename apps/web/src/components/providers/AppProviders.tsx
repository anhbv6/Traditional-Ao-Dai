'use client';

import React, { type ReactNode, useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toast';
import { SmoothScrollProvider } from './SmoothScrollProvider';
import { useAuthStore, establishCustomerSession } from '@/features/auth';
import { rehydrateCart } from '@/features/cart';
import { rehydrateWishlist } from '@/features/wishlist';
import { rehydrateMeasurementDraft } from '@/features/bespoke';
import { hasCustomerSession, refreshBrowserToken, HttpError } from '@/lib/api-client';
import { applySeasonPalette, rehydrateStoreAppearance } from '@/lib/season-theme';
import { resolveStorefrontSeason, type SiteThemeSettings } from '@repo/shared/storefront-settings';

export function AppProviders({ children, theme }: { children: ReactNode; theme?: SiteThemeSettings }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            refetchOnWindowFocus: false,
            retry: false,
          },
        },
      })
  );

  useEffect(() => {
    rehydrateStoreAppearance(theme?.allowDarkMode, !theme);
    if (!theme) return;
    const updateSeason = () => applySeasonPalette(resolveStorefrontSeason(theme), false);
    updateSeason();
    const timer = window.setInterval(updateSeason, 60_000);
    return () => window.clearInterval(timer);
  }, [theme]);

  useEffect(() => {
    rehydrateCart();
    rehydrateWishlist();
    rehydrateMeasurementDraft();
  }, []);

  // Khôi phục phiên KHÁCH HÀNG một lần khi tải ứng dụng:
  // chỉ gọi refresh khi Backend đã đặt cờ `has_session` (khách vãng lai không phát sinh request thừa).
  // Phiên Admin/Staff được quản lý riêng bằng useAdminSession (đọc từ server), không xử lý ở đây.
  useEffect(() => {
    const { setLoading, logout } = useAuthStore.getState();

    if (!hasCustomerSession()) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    (async () => {
      try {
        const accessToken = await refreshBrowserToken();
        if (!isMounted) return;

        if (accessToken) {
          await establishCustomerSession(accessToken);
        } else {
          logout();
        }
      } catch (error) {
        if (!(error instanceof HttpError && error.status === 401)) {
          console.warn('Silent auth refresh error:', error);
        }
        if (isMounted) logout();
      } finally {
        if (isMounted) setLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SmoothScrollProvider clickSparkEnabled={theme?.clickSparkEnabled ?? true}>
        {children}
        <Toaster />
      </SmoothScrollProvider>
    </QueryClientProvider>
  );
}

export default AppProviders;

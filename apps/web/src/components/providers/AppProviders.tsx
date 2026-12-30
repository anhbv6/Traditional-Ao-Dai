'use client';

import React, { type ReactNode, useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toast';
import { SmoothScrollProvider } from './SmoothScrollProvider';
import { customerQueryKey, useAuthStore } from '@/features/auth';
import { rehydrateCart } from '@/features/cart';
import { rehydrateWishlist } from '@/features/wishlist';
import { rehydrateMeasurementDraft } from '@/features/bespoke';
import { hasCustomerSession, refreshBrowserToken } from '@/lib/api-client';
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

  useEffect(() => useAuthStore.subscribe((state, previous) => {
    const previousId = previous.user?.id;
    if (previousId && previousId !== state.user?.id) {
      queryClient.removeQueries({ queryKey: customerQueryKey(previousId) });
    }
  }), [queryClient]);

  useEffect(() => {
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const delays = [1_000, 3_000, 10_000];
    let attempts = 0;

    const restore = async () => {
      const { user, setLoading } = useAuthStore.getState();
      if (user || !hasCustomerSession()) {
        setLoading(false);
        return;
      }

      try {
        await refreshBrowserToken();
      } catch {
        const delay = delays[attempts++];
        if (active && delay !== undefined) {
          retry = setTimeout(() => void restore(), delay);
          return;
        }
      }
      if (active) setLoading(false);
    };

    const onOnline = () => {
      clearTimeout(retry);
      attempts = 0;
      void restore();
    };

    void restore();
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      clearTimeout(retry);
      window.removeEventListener('online', onOnline);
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

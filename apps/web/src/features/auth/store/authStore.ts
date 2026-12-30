import { create } from 'zustand';
import type { StorefrontSessionDto } from '@repo/shared';
import { configureApiClient } from '@/lib/api-client';
import { type AuthUser } from '../types/auth.types';

/**
 * Trạng thái phiên đăng nhập của KHÁCH HÀNG (storefront).
 * - Access token chỉ giữ trong bộ nhớ (không localStorage, không cookie tự ghi)
 * - Refresh token nằm trong cookie httpOnly do Backend quản lý
 * - Phiên Admin/Staff KHÔNG nằm ở đây — xem `useAdminSession` (features/admin/core/session)
 */
interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  sessionVersion: number;
  setUser: (user: AuthUser | null) => void;
  setAuthenticated: (session: StorefrontSessionDto, newLogin?: boolean) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isLoading: true, // true trong lúc khôi phục phiên ban đầu

  sessionVersion: 0,

  setUser: (user) =>
    set((state) => user?.id === state.user?.id ? { user } : state),

  setAuthenticated: ({ accessToken, user }, newLogin = false) =>
    set((state) => ({
      accessToken,
      user,
      isAuthenticated: true,
      isLoading: false,
      sessionVersion: newLogin || state.user?.id !== user.id ? state.sessionVersion + 1 : state.sessionVersion,
    })),

  setLoading: (loading) => set({ isLoading: loading }),

  logout: () =>
    set((state) => ({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      isLoading: false,
      sessionVersion: state.sessionVersion + 1,
    })),
}));

// Đăng ký trạng thái đăng nhập cho HTTP client (lib không được import ngược từ features)
configureApiClient({
  getAccessToken: () => useAuthStore.getState().accessToken,
  getSessionVersion: () => useAuthStore.getState().sessionVersion,
  onSessionRefreshed: (session) => useAuthStore.getState().setAuthenticated(session),
  onSessionExpired: () => useAuthStore.getState().logout(),
});

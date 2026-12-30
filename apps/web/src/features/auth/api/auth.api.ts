import { apiClient, runCustomerSessionChange } from '@/lib/api-client';
import {
  type LoginResponse,
  type OtpSendResponse,
} from '../types/auth.types';

/**
 * Đăng nhập storefront bằng email hoặc SĐT + mật khẩu (mọi vai trò)
 */
export const loginApi = async (data: {
  /** Email hoặc SĐT */
  identifier: string;
  password: string;
  rememberMe: boolean;
}): Promise<LoginResponse> => {
  return runCustomerSessionChange(() => apiClient.post<LoginResponse>('/api/auth/login', data, { skipAuth: true }));
};

/**
 * Đăng xuất khách hàng: Backend xóa phiên và cookie (refreshToken, has_session)
 */
export const logoutApi = async (): Promise<void> => {
  await runCustomerSessionChange(() => apiClient.post('/api/auth/logout', {}, { skipAuth: true }));
};

export const sendOtpApi = async (phone: string, purpose: 'REGISTER' | 'LOGIN' | 'RESET_PASSWORD'): Promise<OtpSendResponse> => {
  return apiClient.post<OtpSendResponse>('/api/auth/otp/send', { phone, purpose }, { skipAuth: true, retryOnUnauthorized: false });
};

export const loginWithOtpApi = async (data: {
  phone: string;
  code: string;
  rememberMe?: boolean;
}): Promise<LoginResponse> => {
  return runCustomerSessionChange(() => apiClient.post<LoginResponse>('/api/auth/login/otp', data, { skipAuth: true }));
};

export const loginWithGoogleApi = async (credential: string, rememberMe: boolean = false): Promise<LoginResponse> => {
  return runCustomerSessionChange(() => apiClient.post<LoginResponse>('/api/auth/google', { credential, rememberMe }, { skipAuth: true }));
};

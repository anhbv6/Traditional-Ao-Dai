import { env } from '../config/env'
import { AppError } from '../core/http/AppError'

/** Báo lỗi rõ ràng khi môi trường chưa có nhà cung cấp SMS thật. */
export function assertSmsAvailable() {
  if (env.NODE_ENV === 'production') throw new AppError(503, 'SMS_DELIVERY_UNAVAILABLE')
}

export interface SmsProvider {
  sendSms(phone: string, message: string): Promise<boolean>
}

// Các thông báo đơn hàng chưa có kênh SMS, không ghi số điện thoại hay nội dung vào log.
export const smsProvider: SmsProvider = {
  sendSms: () => Promise.resolve(false),
}

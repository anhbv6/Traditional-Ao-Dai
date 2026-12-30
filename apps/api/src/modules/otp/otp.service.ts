import { prisma } from '@repo/db'
import { redis } from '../../infra/redis'
import { assertSmsAvailable } from '../../infra/sms'
import { env } from '../../config/env'
import { AppError } from '../../core/http/AppError'
import { generateOtp, normalizeVietnamPhone } from '../../core/utils/phone'
import { assertRateLimit } from '../../core/security/rateLimit'
import { issueVerificationCode, verifyVerificationCode } from '../../core/security/verificationCode'

/** ORDER_EDIT / ORDER_CLAIM: mã gửi tới SĐT của đơn (sửa số đo / địa chỉ, tạo tài khoản từ đơn) — scope = orderId */
export type OtpPurpose = 'REGISTER' | 'LOGIN' | 'RESET_PASSWORD' | 'VERIFY_PHONE' | 'ORDER_EDIT' | 'ORDER_CLAIM'

/** Kết quả gửi OTP. `devCode` chỉ có ngoài production (SMS đang là mock) để web hiện mã lên màn khi test. */
export type SendOtpResult = { success: boolean; ttl: number; devCode?: string }

/** Thời gian chờ giữa 2 lần gửi OTP cho cùng một SĐT + mục đích */
const OTP_COOLDOWN_SECONDS = 60
/** Hạn mức SMS tối đa gửi tới một SĐT mỗi ngày (chống SMS pumping / spam) */
const OTP_DAILY_LIMIT_PER_PHONE = 10

export const OTP_ERROR_KEYS = {
  expired: 'OTP_EXPIRED_OR_NOT_FOUND',
  incorrect: 'OTP_INCORRECT',
  tooManyAttempts: 'OTP_TOO_MANY_ATTEMPTS',
}

function otpKey(purpose: OtpPurpose, target: string) {
  return `otp:${purpose}:${target}`
}

function cooldownKey(purpose: OtpPurpose, target: string) {
  return `otp:cooldown:${purpose}:${target}`
}

async function reserveOtpSend(phone: string, purpose: OtpPurpose, scope: string) {
  const reserved = await redis.set(cooldownKey(purpose, scope), '1', 'EX', OTP_COOLDOWN_SECONDS, 'NX')
  if (!reserved) throw new AppError(429, 'OTP_COOLDOWN_ACTIVE')
  await assertRateLimit(`otp-daily:${phone}`, OTP_DAILY_LIMIT_PER_PHONE, 24 * 60 * 60, 'OTP_DAILY_LIMIT_REACHED')
}

/**
 * Gửi mã OTP tới SĐT (dùng chung cho mọi mục đích).
 * @param scope Phạm vi lưu mã, mặc định là SĐT. Luồng VERIFY_PHONE truyền thêm userId để mã gắn với đúng người yêu cầu.
 */
export async function deliverOtp(
  normalizedPhone: string,
  purpose: OtpPurpose,
  scope: string = normalizedPhone
): Promise<SendOtpResult> {
  assertSmsAvailable()
  await reserveOtpSend(normalizedPhone, purpose, scope)
  const ttl = env.OTP_TTL_SECONDS
  const code = await issueVerificationCode(otpKey(purpose, scope), ttl)

  // Khi chưa tích hợp SMS, chỉ môi trường phát triển/kiểm thử được nhận mã.
  return { success: true, ttl, devCode: code }
}

/**
 * Gửi OTP cho các luồng công khai (đăng ký, đăng nhập, quên mật khẩu)
 */
export async function sendOtp(phone: string, purpose: Exclude<OtpPurpose, 'VERIFY_PHONE' | 'ORDER_EDIT' | 'ORDER_CLAIM'>): Promise<SendOtpResult> {
  const normalizedPhone = normalizeVietnamPhone(phone)
  if (!normalizedPhone) {
    throw new AppError(400, 'INVALID_PHONE_NUMBER')
  }

  assertSmsAvailable()
  const existingUser = await prisma.user.findUnique({
    where: { phone: normalizedPhone },
    select: { status: true, phoneVerifiedAt: true },
  })
  // Mọi vai trò đều đăng nhập storefront được; tài khoản đã xóa coi như không tồn tại
  const canUsePhoneAuth = existingUser?.status === 'ACTIVE' && existingUser.phoneVerifiedAt !== null

  if (purpose === 'REGISTER' && existingUser?.phoneVerifiedAt) {
    // Không gửi SMS vô ích cho số đã được đăng ký & xác minh.
    // SĐT chỉ khai báo (chưa xác minh) ở tài khoản khác vẫn được gửi OTP để chủ thật nhận lại số.
    throw new AppError(400, 'PHONE_ALREADY_EXISTS')
  }

  if (purpose !== 'REGISTER' && !canUsePhoneAuth) {
    // Phản hồi và giới hạn gửi giống tài khoản hợp lệ. Mã thử không được lưu.
    await reserveOtpSend(normalizedPhone, purpose, normalizedPhone)
    const result: SendOtpResult = { success: true, ttl: env.OTP_TTL_SECONDS }
    if (purpose === 'LOGIN') result.devCode = generateOtp()
    return result
  }

  return deliverOtp(normalizedPhone, purpose)
}

/**
 * Xác minh OTP (giới hạn số lần nhập sai, đúng mã thì hủy mã)
 */
export async function verifyOtp(
  phone: string,
  purpose: OtpPurpose,
  code: string,
  scope?: string
): Promise<boolean> {
  const normalizedPhone = normalizeVietnamPhone(phone)
  if (!normalizedPhone) {
    throw new AppError(400, 'INVALID_PHONE_NUMBER')
  }

  const target = scope ?? normalizedPhone
  await verifyVerificationCode(otpKey(purpose, target), code, OTP_ERROR_KEYS)

  // Cho phép yêu cầu mã mới ngay sau khi đã dùng mã thành công
  await redis.del(cooldownKey(purpose, target))

  return true
}

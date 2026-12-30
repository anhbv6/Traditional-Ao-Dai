import { redis } from '../../infra/redis'
import { generateOtp } from '../utils/phone'
import { AppError } from '../http/AppError'

/** Số lần nhập sai tối đa cho mỗi mã trước khi mã bị hủy */
export const MAX_VERIFICATION_ATTEMPTS = 5

export interface VerificationErrorKeys {
  /** Mã không tồn tại hoặc đã hết hạn */
  expired: string
  /** Mã nhập sai */
  incorrect: string
  /** Nhập sai quá số lần cho phép -> mã bị hủy */
  tooManyAttempts: string
}

function attemptsKey(codeKey: string) {
  return `${codeKey}:attempts`
}

// Đếm lần thử, so đủ các byte và tiêu thụ mã trong cùng một lệnh Redis.
const VERIFY_CODE_SCRIPT = `
  local saved = redis.call('GET', KEYS[1])
  if not saved then return 0 end

  local attempts = redis.call('INCR', KEYS[2])
  if attempts == 1 then
    redis.call('PEXPIRE', KEYS[2], math.max(1, redis.call('PTTL', KEYS[1])))
  end

  local supplied = ARGV[1]
  local difference = bit.bxor(#saved, #supplied)
  for index = 1, #saved do
    difference = bit.bor(difference, bit.bxor(saved:byte(index), supplied:byte(index) or 0))
  end

  if difference == 0 then
    redis.call('DEL', KEYS[1], KEYS[2])
    return 1
  end
  if attempts >= tonumber(ARGV[2]) then
    redis.call('DEL', KEYS[1], KEYS[2])
    return 3
  end
  return 2
`

/**
 * Sinh mã số mới, lưu vào Redis với TTL và reset bộ đếm số lần nhập sai
 */
export async function issueVerificationCode(codeKey: string, ttlSec: number, length = 6): Promise<string> {
  const code = generateOtp(length)
  await redis.multi().set(codeKey, code, 'EX', ttlSec).del(attemptsKey(codeKey)).exec()
  return code
}

/** Xác minh và tiêu thụ mã trong một thao tác Redis, tối đa năm lần thử. */
export async function verifyVerificationCode(
  codeKey: string,
  code: string,
  errors: VerificationErrorKeys
): Promise<void> {
  const result = await redis.eval(VERIFY_CODE_SCRIPT, 2, codeKey, attemptsKey(codeKey), code, MAX_VERIFICATION_ATTEMPTS)
  switch (result) {
    case 0: throw new AppError(400, errors.expired)
    case 1: return
    case 2: throw new AppError(400, errors.incorrect)
    case 3: throw new AppError(429, errors.tooManyAttempts)
    default: throw new Error('Unexpected verification result')
  }
}

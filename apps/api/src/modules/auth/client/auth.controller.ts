import { type Request, type Response, type NextFunction } from 'express'
import { AUTH_COOKIES } from '@repo/shared'
import * as authService from './auth.service'
import * as userService from '../../user/user.service'
import { type AuthenticatedRequest } from '../../../core/middlewares/authGuard'
import { AppError } from '../../../core/http/AppError'
import { sendSuccess, sendError } from '../../../core/http/response'
import { clearCustomerSessionCookies, setCustomerSessionCookies } from '../../../core/security/authCookies'

function getClientIp(req: Request): string | undefined {
  // `trust proxy` đã được cấu hình ở index.ts nên req.ip là IP thật (không tự đọc X-Forwarded-For vì client có thể giả mạo)
  return req.ip
}

function getRefreshTokenCookie(req: Request): string | undefined {
  const value = req.cookies?.[AUTH_COOKIES.refreshToken]
  return typeof value === 'string' && value ? value : undefined
}

/**
 * Gửi mã xác minh email trước khi đăng ký bằng email
 */
export async function sendRegisterEmailCode(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.sendRegisterEmailCode(req.body)
    return sendSuccess(res, {
      data: result,
      message: 'VERIFICATION_CODE_SENT',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for Client Registration
 */
export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.clientRegister(req.body)
    return sendSuccess(res, {
      data: null,
      message: 'REGISTER_SUCCESS',
      statusCode: 201,
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for Client Login
 */
export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.clientLogin(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: getClientIp(req),
    })
    setCustomerSessionCookies(res, result.refreshToken, result.rememberMe, result.refreshTokenExpiresAt)
    return sendSuccess(res, {
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
      message: 'LOGIN_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for refreshing client access token.
 */
export async function refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const refreshToken = getRefreshTokenCookie(req)
    if (!refreshToken) {
      clearCustomerSessionCookies(res)
      return sendError(res, {
        statusCode: 401,
        message: 'REFRESH_TOKEN_MISSING',
      })
    }

    const result = await authService.refreshClientToken(refreshToken)
    if (result.refreshToken) {
      setCustomerSessionCookies(res, result.refreshToken, result.rememberMe, result.refreshTokenExpiresAt)
    }
    return sendSuccess(res, {
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
      message: 'REFRESH_TOKEN_SUCCESS',
    })
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 401) clearCustomerSessionCookies(res)
    return next(error)
  }
}

/**
 * Controller handler to check duplicate email and phone number in real-time
 */
export async function checkAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, phone } = req.query as { email?: string; phone?: string }
    const result = await authService.checkAccountAvailability(email, phone)
    return sendSuccess(res, {
      data: result,
      message: 'CHECK_ACCOUNT_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for revoking the current client session.
 */
export async function logout(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const refreshToken = getRefreshTokenCookie(req)
    if (refreshToken) {
      await authService.logoutClientByRefreshToken(refreshToken)
    }

    clearCustomerSessionCookies(res)
    return sendSuccess(res, {
      data: null,
      message: 'LOGOUT_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler to fetch logged in user profile (me)
 */
export async function getMe(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user?.userId
    if (!userId) {
      return sendError(res, {
        statusCode: 401,
        message: 'UNAUTHORIZED',
      })
    }

    const user = await userService.getProfile(userId)
    return sendSuccess(res, {
      data: user,
      message: 'GET_PROFILE_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}



/**
 * Controller handler for client login with OTP
 */
export async function loginWithOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.clientLoginWithOtp(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: getClientIp(req),
    })
    setCustomerSessionCookies(res, result.refreshToken, result.rememberMe, result.refreshTokenExpiresAt)
    return sendSuccess(res, {
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
      message: 'LOGIN_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for client login/registration with Google OAuth
 */
export async function loginWithGoogle(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { credential, rememberMe = true } = req.body
    const result = await authService.clientLoginWithGoogle(
      credential,
      {
        userAgent: req.headers['user-agent'],
        ipAddress: getClientIp(req),
      },
      rememberMe
    )
    setCustomerSessionCookies(res, result.refreshToken, result.rememberMe, result.refreshTokenExpiresAt)
    return sendSuccess(res, {
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
      message: 'LOGIN_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for forgot password via Email
 */
export async function forgotPasswordEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.sendForgotPasswordEmail(req.body)
    return sendSuccess(res, {
      message: 'VERIFICATION_CODE_SENT',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for verifying Email reset code before password change
 */
export async function verifyResetPasswordEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.verifyResetPasswordEmailCode(req.body)
    return sendSuccess(res, {
      data: result,
      message: 'RESET_CODE_VERIFIED',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for verifying SMS reset OTP before password change
 */
export async function verifyResetPasswordPhone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.verifyResetPasswordPhoneCode(req.body)
    return sendSuccess(res, {
      data: result,
      message: 'RESET_CODE_VERIFIED',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for reset password via Email code
 */
export async function resetPasswordEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.resetPasswordByEmail(req.body)
    return sendSuccess(res, {
      message: 'PASSWORD_RESET_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Controller handler for reset password via SMS OTP
 */
export async function resetPasswordPhone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.resetPasswordByPhone(req.body)
    return sendSuccess(res, {
      message: 'PASSWORD_RESET_SUCCESS',
    })
  } catch (error) {
    return next(error)
  }
}

/**
 * Tạo tài khoản từ đơn khách vãng lai rồi đăng nhập luôn (đặt cookie phiên storefront)
 */
export async function registerFromOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.registerFromOrder(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: getClientIp(req),
    })
    setCustomerSessionCookies(res, result.refreshToken, result.rememberMe, result.refreshTokenExpiresAt)
    return sendSuccess(res, {
      data: { accessToken: result.accessToken, user: result.user },
      message: 'REGISTER_FROM_ORDER_SUCCESS',
      statusCode: 201,
    })
  } catch (error) {
    return next(error)
  }
}

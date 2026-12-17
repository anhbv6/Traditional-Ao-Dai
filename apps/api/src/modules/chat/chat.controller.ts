import { type Response, type NextFunction } from 'express'
import { env } from '../../config/env'
import { sendSuccess } from '../../core/http/response'
import { type AuthenticatedRequest } from '../../core/middlewares/authGuard'
import { type SendChatMessageBody } from './chat.schema'
import * as chatService from './chat.service'

function readGuestToken(req: AuthenticatedRequest): string | undefined {
  const raw = req.cookies?.[chatService.CHAT_GUEST_COOKIE]
  return typeof raw === 'string' && raw.length >= 16 ? raw : undefined
}

export async function getConversation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const markRead = req.query.markRead === '1'
    const data = await chatService.getCustomerConversation(
      { customerId: req.user?.userId, guestToken: readGuestToken(req) },
      markRead,
    )
    return sendSuccess(res, {
      statusCode: 200,
      message: 'CHAT_CONVERSATION_FOUND',
      data,
    })
  } catch (error) {
    return next(error)
  }
}

export async function sendMessage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await chatService.sendCustomerMessage(
      { customerId: req.user?.userId, guestToken: readGuestToken(req) },
      req.body as SendChatMessageBody,
    )

    if (result.newGuestToken) {
      res.cookie(chatService.CHAT_GUEST_COOKIE, result.newGuestToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        maxAge: chatService.CHAT_GUEST_COOKIE_MAX_AGE_MS,
        path: '/',
      })
    }

    return sendSuccess(res, {
      statusCode: 201,
      message: 'CHAT_MESSAGE_SENT',
      data: {
        conversationId: result.conversationId,
        messages: result.messages,
      },
    })
  } catch (error) {
    return next(error)
  }
}

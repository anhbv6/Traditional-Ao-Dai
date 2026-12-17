import { Router } from 'express'
import { optionalAuth } from '../../core/middlewares/authGuard'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { validate } from '../../core/middlewares/validate'
import * as controller from './chat.controller'
import { getChatConversationSchema, sendChatMessageSchema } from './chat.schema'

const router = Router()

/**
 * @openapi
 * /api/chat/conversation:
 *   get:
 *     summary: Lấy hội thoại "Chat với cửa hàng" hiện tại của khách hàng
 *     tags: [Chat]
 *     parameters:
 *       - in: query
 *         name: markRead
 *         schema: { type: string, enum: ['0', '1'] }
 *     responses:
 *       200:
 *         description: CHAT_CONVERSATION_FOUND
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.get(
  '/conversation',
  validate(getChatConversationSchema),
  rateLimit({ name: 'chat-poll-ip', max: 120, windowSec: 60 }),
  optionalAuth,
  controller.getConversation,
)

/**
 * @openapi
 * /api/chat/messages:
 *   post:
 *     summary: Khách hàng gửi tin nhắn tới cửa hàng
 *     tags: [Chat]
 *     responses:
 *       201:
 *         description: CHAT_MESSAGE_SENT
 *       400:
 *         description: VALIDATION_ERROR | CHAT_MESSAGE_REQUIRED
 *       429:
 *         description: TOO_MANY_REQUESTS
 */
router.post(
  '/messages',
  validate(sendChatMessageSchema),
  rateLimit({ name: 'chat-send-ip', max: 15, windowSec: 60 }),
  optionalAuth,
  controller.sendMessage,
)

export default router

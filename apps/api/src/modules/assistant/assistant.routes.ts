import { Router } from 'express'
import { validate } from '../../core/middlewares/validate'
import { rateLimit } from '../../core/middlewares/rateLimit'
import { customerAssistantChatSchema } from './assistant.schema'
import * as controller from './assistant.controller'

const router = Router()

/**
 * @openapi
 * /api/assistant/chat:
 *   post:
 *     summary: Trợ lý AI tư vấn sản phẩm công khai cho khách hàng
 *     tags: [Assistant]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [message]
 *             properties:
 *               message: { type: string, minLength: 1, maxLength: 500 }
 *               locale: { type: string, enum: [vi, en], default: vi }
 *               previousInteractionId: { type: string, nullable: true }
 *     responses:
 *       200:
 *         description: ASSISTANT_REPLY_SUCCESS
 *       400:
 *         description: VALIDATION_ERROR
 *       429:
 *         description: TOO_MANY_REQUESTS
 *       502:
 *         description: ASSISTANT_REQUEST_FAILED
 *       503:
 *         description: ASSISTANT_NOT_CONFIGURED
 */
router.post(
  '/chat',
  validate(customerAssistantChatSchema),
  // 3 lớp hạn mức chống spam & bảo vệ quota Free Tier cho khu quản trị:
  // 1) Ngắn hạn: tối đa 6 tin/phút/IP  2) Theo ngày: tối đa 25 tin/ngày/IP  3) Toàn hệ thống: tối đa 200 tin/ngày
  rateLimit({ name: 'assistant-chat-min', max: 6, windowSec: 60 }),
  rateLimit({ name: 'assistant-chat-day', max: 25, windowSec: 86_400 }),
  rateLimit({ name: 'assistant-chat-global-day', max: 200, windowSec: 86_400, key: () => 'global' }),
  controller.chat,
)

export default router

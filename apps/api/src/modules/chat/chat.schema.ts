import { z } from 'zod'
import { LOCALES } from '@repo/shared'

const safeImageUrl = z.string().regex(/^(https:\/\/|\/)/, 'INVALID_IMAGE_URL').max(500)

export const getChatConversationSchema = z.object({
  query: z.object({
    markRead: z.enum(['0', '1']).optional(),
  }),
})

export const sendChatMessageSchema = z.object({
  body: z
    .object({
      content: z.string().trim().max(1000, 'VALIDATION_ERROR').default(''),
      attachments: z.array(safeImageUrl).max(3, 'VALIDATION_ERROR').default([]),
      guestName: z.string().trim().max(80).optional(),
      guestPhone: z.string().trim().max(20).optional(),
      locale: z.enum(LOCALES).default('vi'),
    })
    .refine((data) => data.content.length > 0 || data.attachments.length > 0, {
      message: 'CHAT_MESSAGE_REQUIRED',
      path: ['content'],
    }),
})

export type SendChatMessageBody = z.infer<typeof sendChatMessageSchema>['body']

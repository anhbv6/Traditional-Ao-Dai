import { z } from 'zod'
import { LOCALES } from '@repo/shared'

export const customerAssistantChatSchema = z.object({
  body: z.object({
    message: z.string().trim().min(1, 'VALIDATION_ERROR').max(500, 'VALIDATION_ERROR'),
    locale: z.enum(LOCALES).default('vi'),
    previousInteractionId: z.string().trim().max(200).nullable().optional(),
  }),
})

export type CustomerAssistantChatBody = z.infer<typeof customerAssistantChatSchema>['body']

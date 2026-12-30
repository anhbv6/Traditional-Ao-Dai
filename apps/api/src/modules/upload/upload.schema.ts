import { z } from 'zod'
import { UPLOAD_FOLDERS } from '@repo/shared'

export const uploadQuerySchema = z.object({
  query: z.object({
    folder: z.enum(UPLOAD_FOLDERS).optional().default('general'),
  }),
})

export type UploadQueryInput = z.infer<typeof uploadQuerySchema>

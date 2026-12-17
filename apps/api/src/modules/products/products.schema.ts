import { z } from 'zod'

export const productSlugSchema = z.object({ params: z.object({ slug: z.string().trim().min(1).max(200) }) })

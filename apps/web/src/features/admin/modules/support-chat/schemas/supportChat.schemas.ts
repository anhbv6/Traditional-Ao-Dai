import { z } from "zod";

const safeImageUrl = z.string().regex(/^(https:\/\/|\/(?!\/))/, "INVALID_IMAGE_URL").max(500);

export const conversationIdSchema = z.object({
  conversationId: z.string().uuid("VALIDATION_ERROR"),
});

export const replySupportConversationSchema = z
  .object({
    conversationId: z.string().uuid("VALIDATION_ERROR"),
    content: z.string().trim().max(1000, "VALIDATION_ERROR").default(""),
    attachments: z.array(safeImageUrl).max(3, "VALIDATION_ERROR").default([]),
  })
  .refine((data) => data.content.length > 0 || data.attachments.length > 0, {
    message: "CHAT_MESSAGE_REQUIRED",
    path: ["content"],
  });

export const assignSupportConversationSchema = z.object({
  conversationId: z.string().uuid("VALIDATION_ERROR"),
  assignToMe: z.boolean(),
});

export const updateSupportStatusSchema = z.object({
  conversationId: z.string().uuid("VALIDATION_ERROR"),
  status: z.enum(["OPEN", "RESOLVED"]),
});

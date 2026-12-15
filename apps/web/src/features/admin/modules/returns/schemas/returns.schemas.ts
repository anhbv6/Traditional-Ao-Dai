import { z } from "zod";

const noteNullable = z.string().trim().max(1000).nullable();
const isoNullable = z.string().datetime({ offset: true }).nullable();

const ticketActionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ACCEPT"), appointmentAt: isoNullable, note: noteNullable }),
  z.object({ kind: z.literal("REJECT"), note: z.string().trim().min(1).max(1000) }),
  z.object({ kind: z.literal("RECEIVE"), trackingCode: z.string().trim().max(100).nullable(), note: noteNullable }),
  z.object({ kind: z.literal("READY"), fee: z.number().int().min(0).max(100_000_000), note: noteNullable }),
  z.object({ kind: z.literal("REQUEST_REFUND"), note: noteNullable }),
  z.object({ kind: z.literal("DONE"), note: noteNullable }),
  z.object({ kind: z.literal("NOTE"), note: z.string().trim().min(1).max(1000) }),
]);

export const performReturnTicketSchema = z.object({
  ticketId: z.uuid(),
  action: ticketActionSchema,
});

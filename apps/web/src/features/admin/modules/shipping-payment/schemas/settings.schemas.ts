import { z } from "zod";
import { PAYMENT_METHODS } from "@repo/shared/orders";
import { initialShippingPayment } from "../data/shippingPayment.defaults";
import { settingsIssues, TIME_REGEX } from "../utils/shippingRules";

const money = z.number().int().min(0).max(1_000_000_000);
const days = z.number().int().min(0).max(365);
const id = z.string().trim().min(1).max(100);
const note = z.string().trim().max(1000);
const provinceCodes = new Set(initialShippingPayment().provinces.map((province) => province.code));
const zone = z.object({
  id, name: id, provinceCodes: z.array(z.string().refine((code) => provinceCodes.has(code))).max(34),
  baseFee: money, extraItemFee: money, etaMinDays: days, etaMaxDays: days, carrierId: id, freeShipEligible: z.boolean(),
});
const carrier = z.object({ id, name: id, kind: z.enum(["COURIER", "SHOP_DELIVERY", "PICKUP"]), isActive: z.boolean(), note });
const method = z.object({ method: z.enum(PAYMENT_METHODS), enabled: z.boolean(), customerNote: note });
export const settingsSchema = z.object({
  zones: z.array(zone).max(100), carriers: z.array(carrier).max(100),
  methods: z.array(method).length(PAYMENT_METHODS.length),
  freeShipping: z.object({ enabled: z.boolean(), threshold: money, tailoredAlwaysFree: z.boolean() }),
  fulfillment: z.object({
    prepDays: days, cutoffTime: z.string().regex(TIME_REGEX), giftWrapEnabled: z.boolean(), giftWrapFee: money,
    pause: z.object({ from: z.iso.date(), to: z.iso.date(), message: note }).refine((p) => p.from <= p.to).nullable(),
  }),
  bank: z.object({ bankBin: note, bankName: note, accountNumber: note, accountName: note, branch: note }),
  cod: z.object({ maxOrderValue: money.nullable(), verifiedPhoneOnly: z.boolean() }),
  deposit: z.object({ percent: z.number().int().min(30).max(50), requiredAbove: money.nullable() }),
  deadline: z.object({ remindAfterHours: z.number().int().positive(), autoCancelAfterHours: z.number().int().positive().nullable() })
    .refine((d) => d.autoCancelAfterHours === null || d.autoCancelAfterHours > d.remindAfterHours),
}).refine((s) => {
  const carriers = new Set(s.carriers.map((c) => c.id));
  return carriers.size === s.carriers.length && new Set(s.zones.map((z) => z.id)).size === s.zones.length
    && new Set(s.methods.map((m) => m.method)).size === PAYMENT_METHODS.length
    && s.zones.every((z) => carriers.has(z.carrierId) && new Set(z.provinceCodes).size === z.provinceCodes.length)
    && !settingsIssues(s, initialShippingPayment().provinces).some((i) => i.level === "block");
});
export const saveSchema = z.object({ version: z.number().int().nonnegative(), settings: settingsSchema });

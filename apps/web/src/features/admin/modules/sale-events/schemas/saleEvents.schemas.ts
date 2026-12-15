import { z } from "zod";
import { SALE_DISCOUNT_TYPES, SALE_SCOPES } from "@repo/shared/promotions";

const money = z.number().int().min(0).max(1_000_000_000);
const isoDateTime = z.string().datetime({ offset: true, message: "SALE_EVENT_INVALID_DATES" });

const productRuleInputSchema = z.object({
  productId: z.uuid(),
  overridePrice: money.nullable(),
  quota: z.number().int().positive("SALE_EVENT_INVALID_LIMIT").max(100_000).nullable(),
});

/** Form tạo / sửa chương trình sale — luật chéo trường kiểm tra ở `superRefine` */
export const saleEventFormSchema = z
  .object({
    name: z.string().trim().min(1, "SALE_EVENT_NAME_REQUIRED").max(80),
    nameEn: z.string().trim().max(80).optional().default(""),
    badge: z.string().trim().max(18),
    badgeEn: z.string().trim().max(18).optional().default(""),
    description: z.string().trim().max(300).optional().default(""),
    descriptionEn: z.string().trim().max(300).optional().default(""),
    startAt: isoDateTime,
    endAt: isoDateTime,
    discountType: z.enum(SALE_DISCOUNT_TYPES),
    value: z.number().min(0, "SALE_EVENT_INVALID_VALUE"),
    scope: z.enum(SALE_SCOPES),
    scopeIds: z.array(z.uuid()).max(500),
    excludeCustom: z.boolean(),
    excludedProductIds: z.array(z.uuid()).max(500),
    productRules: z.array(productRuleInputSchema).max(500),
    perCustomerLimit: z.number().int().positive("SALE_EVENT_INVALID_LIMIT").max(1_000).nullable(),
    stackWithCoupon: z.boolean(),
    showCountdown: z.boolean(),
    featuredOnHome: z.boolean(),
    publish: z.boolean(),
  })
  .superRefine((input, ctx) => {
    if (Date.parse(input.endAt) <= Date.parse(input.startAt)) {
      ctx.addIssue({ code: "custom", path: ["endAt"], message: "SALE_EVENT_INVALID_DATES" });
    }
    if (input.publish) {
      if (!input.badge.trim()) {
        ctx.addIssue({ code: "custom", path: ["badge"], message: "SALE_EVENT_BADGE_REQUIRED" });
      }
      if (input.value <= 0) {
        ctx.addIssue({ code: "custom", path: ["value"], message: "SALE_EVENT_INVALID_VALUE" });
      }
      if (input.scope !== "ALL" && input.scopeIds.length === 0) {
        ctx.addIssue({ code: "custom", path: ["scopeIds"], message: "SALE_EVENT_NO_PRODUCTS" });
      }
    }
    if (input.discountType === "PERCENTAGE" && input.value > 90) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "SALE_EVENT_INVALID_VALUE" });
    }
    if (input.discountType !== "PERCENTAGE" && (!Number.isInteger(input.value) || input.value > 1_000_000_000)) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "SALE_EVENT_INVALID_VALUE" });
    }
  });

export const createSaleEventSchema = saleEventFormSchema;
export const updateSaleEventSchema = z.object({ saleEventId: z.uuid(), values: saleEventFormSchema });
export const saleEventIdSchema = z.object({ saleEventId: z.uuid() });
export const setSaleEventStatusSchema = z.object({
  saleEventId: z.uuid(),
  status: z.enum(["PUBLISHED", "PAUSED"]),
});

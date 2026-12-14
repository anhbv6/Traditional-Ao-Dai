import { z } from "zod";
import { PAYMENT_METHODS } from "@repo/shared/orders";
import {
  DEFAULT_FALLBACK_SHIPPING,
  DEFAULT_INTERNATIONAL_PAYMENT,
  DEFAULT_INTERNATIONAL_ZONES,
  DEFAULT_SHIPPING_PARTNERS,
  DEFAULT_SHOP_DELIVERY,
  DEFAULT_STORE_PICKUP,
  initialShippingPayment,
} from "../data/shippingPayment.defaults";
import { SHIPPING_PARTNER_CODES } from "../types/shippingPayment.types";
import { settingsIssues } from "../utils/shippingRules";

const money = z.number().int().min(0).max(1_000_000_000);
const days = z.number().int().min(0).max(365);
const id = z.string().trim().min(1).max(100);
const note = z.string().trim().max(1000);
const provinceCodes = new Set(initialShippingPayment().provinces.map((province) => province.code));

const pickupSchema = z
  .object({
    enabled: z.boolean(),
    locationIds: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
    note,
  })
  .default(() => ({ ...DEFAULT_STORE_PICKUP, locationIds: [] }));

const shopDeliveryBranchSchema = z.object({
  locationId: id,
  enabled: z.boolean(),
  provinceCode: z
    .string()
    .trim()
    .refine((code) => !code || provinceCodes.has(code)),
  wardCodes: z.array(z.number().int().positive()).max(500),
  fee: money,
  extraItemFee: money,
  etaMinDays: days,
  etaMaxDays: days,
  freeShipEligible: z.boolean(),
  note,
});

const shopDeliverySchema = z
  .object({
    enabled: z.boolean(),
    branches: z.array(shopDeliveryBranchSchema).max(50).default([]),
    provinceCode: z
      .string()
      .trim()
      .refine((code) => !code || provinceCodes.has(code)),
    wardCodes: z.array(z.number().int().positive()).max(500),
    fee: money,
    extraItemFee: money,
    etaMinDays: days,
    etaMaxDays: days,
    freeShipEligible: z.boolean(),
    note,
  })
  .default(() => ({ ...DEFAULT_SHOP_DELIVERY, branches: [], wardCodes: [] }));

const partnerSchema = z.object({
  code: z.enum(SHIPPING_PARTNER_CODES),
  enabled: z.boolean(),
  shopName: z.string().trim().max(120),
  shopId: z.string().trim().max(60),
  tokenMasked: z.string().trim().max(60).default(""),
  hasToken: z.boolean().default(false),
  sandbox: z.boolean().default(false),
  note,
});

const partnersSchema = z
  .array(partnerSchema)
  .max(SHIPPING_PARTNER_CODES.length)
  .default(() => DEFAULT_SHIPPING_PARTNERS.map((item) => ({ ...item })))
  .transform((items) => {
    const byCode = new Map(items.map((item) => [item.code, item]));
    return DEFAULT_SHIPPING_PARTNERS.map((fallback) => byCode.get(fallback.code) ?? { ...fallback });
  });

const fallbackShippingSchema = z
  .object({
    defaultWeightGrams: z.number().int().min(50).max(50_000),
    baseFee: money,
    extraItemFee: money,
    etaMinDays: days,
    etaMaxDays: days,
    freeShipEligible: z.boolean(),
  })
  .default(() => ({ ...DEFAULT_FALLBACK_SHIPPING }));

const internationalZone = z.object({
  id,
  name: id,
  countryCodes: z.array(z.string().regex(/^[A-Z]{2}$/).refine((code) => code !== "VN")).max(250),
  baseFee: money,
  extraItemFee: money,
  etaMinDays: days,
  etaMaxDays: days,
  carrierName: id,
  freeShipEligible: z.boolean(),
});

const method = z.object({ method: z.enum(PAYMENT_METHODS), enabled: z.boolean(), customerNote: note });

const international = z
  .object({
    swift: z
      .object({
        enabled: z.boolean(),
        swiftCode: z.string().trim().max(11),
        note,
      })
      .default({ ...DEFAULT_INTERNATIONAL_PAYMENT.swift }),
    paypal: z
      .object({
        enabled: z.boolean(),
        account: z.string().trim().max(200),
        note,
      })
      .default({ ...DEFAULT_INTERNATIONAL_PAYMENT.paypal }),
    cardGateway: z
      .object({
        enabled: z.literal(false).default(false),
      })
      .default({ enabled: false }),
  })
  .default({
    swift: { ...DEFAULT_INTERNATIONAL_PAYMENT.swift },
    paypal: { ...DEFAULT_INTERNATIONAL_PAYMENT.paypal },
    cardGateway: { enabled: false },
  });

export const settingsSchema = z
  .object({
    pickup: pickupSchema,
    shopDelivery: shopDeliverySchema,
    partners: partnersSchema,
    fallbackShipping: fallbackShippingSchema,
    internationalShippingEnabled: z.boolean().default(false),
    internationalZones: z
      .array(internationalZone)
      .max(50)
      .default(() => DEFAULT_INTERNATIONAL_ZONES.map((item) => ({ ...item, countryCodes: [...item.countryCodes] }))),
    domesticPaymentEnabled: z.boolean().default(true),
    internationalPaymentEnabled: z.boolean().default(false),
    methods: z.array(method).length(PAYMENT_METHODS.length),
    freeShipping: z.object({ enabled: z.boolean(), threshold: money, tailoredAlwaysFree: z.boolean() }),
    deliveryPause: z
      .object({ from: z.iso.date(), to: z.iso.date(), message: note })
      .refine((p) => p.from <= p.to)
      .nullable()
      .default(null),
    bank: z.object({ bankBin: note, bankName: note, accountNumber: note, accountName: note, branch: note, international }),
    cod: z.object({ maxOrderValue: money.nullable(), verifiedPhoneOnly: z.boolean() }),
    deposit: z.object({ percent: z.number().int().min(30).max(50), requiredAbove: money.nullable() }),
    deadline: z
      .object({ remindAfterHours: z.number().int().positive(), autoCancelAfterHours: z.number().int().positive().nullable() })
      .refine((d) => d.autoCancelAfterHours === null || d.autoCancelAfterHours > d.remindAfterHours),
  })
  .refine((s) => {
    return (
      new Set(s.internationalZones.map((z) => z.id)).size === s.internationalZones.length &&
      s.internationalZones.every((z) => new Set(z.countryCodes).size === z.countryCodes.length && z.etaMinDays <= z.etaMaxDays) &&
      new Set(s.methods.map((m) => m.method)).size === PAYMENT_METHODS.length &&
      !settingsIssues(s).some((i) => i.level === "block")
    );
  });

export const tokenUpdatesSchema = z
  .partialRecord(z.enum(SHIPPING_PARTNER_CODES), z.string().trim().max(500).nullable())
  .optional();

export const saveSchema = z.object({
  version: z.number().int().nonnegative(),
  settings: settingsSchema,
  tokenUpdates: tokenUpdatesSchema,
});

export const testPartnerSchema = z.object({
  code: z.enum(SHIPPING_PARTNER_CODES),
  token: z.string().trim().max(500).optional(),
  shopId: z.string().trim().max(60).optional(),
  sandbox: z.boolean().default(false),
});

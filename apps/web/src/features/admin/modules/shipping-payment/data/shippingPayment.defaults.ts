import { VIETNAM_PROVINCES } from "@repo/shared/shipping-payment";
import {
  type FallbackShippingConfig,
  type InternationalPaymentConfig,
  type InternationalShippingZone,
  type Province,
  type ShippingPartnerConfig,
  type ShippingPaymentData,
  type ShopDeliveryConfig,
  type StorePickupConfig,
} from "../types/shippingPayment.types";

export const FALLBACK_PROVINCES: Province[] = VIETNAM_PROVINCES;

export const DEFAULT_STORE_PICKUP: StorePickupConfig = {
  enabled: true,
  locationIds: [],
  note: "",
};

export const DEFAULT_SHOP_DELIVERY: ShopDeliveryConfig = {
  enabled: true,
  branches: [],
  provinceCode: "",
  wardCodes: [],
  fee: 20_000,
  extraItemFee: 0,
  etaMinDays: 0,
  etaMaxDays: 1,
  freeShipEligible: true,
  note: "",
};

export const DEFAULT_SHIPPING_PARTNERS: ShippingPartnerConfig[] = [
  {
    code: "GHN",
    enabled: false,
    shopName: "",
    shopId: "",
    tokenMasked: "",
    hasToken: false,
    sandbox: false,
    note: "",
  },
  {
    code: "GHTK",
    enabled: false,
    shopName: "",
    shopId: "",
    tokenMasked: "",
    hasToken: false,
    sandbox: false,
    note: "",
  },
  {
    code: "VIETTEL_POST",
    enabled: false,
    shopName: "",
    shopId: "",
    tokenMasked: "",
    hasToken: false,
    sandbox: false,
    note: "",
  },
];

export const DEFAULT_FALLBACK_SHIPPING: FallbackShippingConfig = {
  defaultWeightGrams: 500,
  baseFee: 35_000,
  extraItemFee: 5_000,
  etaMinDays: 2,
  etaMaxDays: 4,
  freeShipEligible: true,
};

export const DEFAULT_INTERNATIONAL_ZONES: InternationalShippingZone[] = [
  {
    id: "iz-sea",
    name: "Đông Nam Á",
    countryCodes: ["SG", "TH", "MY", "ID", "PH", "KH", "LA"],
    baseFee: 350_000,
    extraItemFee: 100_000,
    etaMinDays: 4,
    etaMaxDays: 7,
    carrierName: "VNPost EMS",
    freeShipEligible: false,
  },
  {
    id: "iz-apac",
    name: "Châu Á & Úc",
    countryCodes: ["JP", "KR", "TW", "HK", "AU", "NZ"],
    baseFee: 550_000,
    extraItemFee: 150_000,
    etaMinDays: 5,
    etaMaxDays: 10,
    carrierName: "DHL Express",
    freeShipEligible: false,
  },
  {
    id: "iz-west",
    name: "Bắc Mỹ & Châu Âu",
    countryCodes: ["US", "CA", "GB", "FR", "DE", "NL", "CH"],
    baseFee: 750_000,
    extraItemFee: 200_000,
    etaMinDays: 6,
    etaMaxDays: 12,
    carrierName: "DHL Express",
    freeShipEligible: false,
  },
];

export const DEFAULT_INTERNATIONAL_PAYMENT: InternationalPaymentConfig = {
  swift: {
    enabled: false,
    swiftCode: "",
    note: "",
  },
  paypal: {
    enabled: false,
    account: "",
    note: "",
  },
  cardGateway: {
    enabled: false,
  },
};

export function initialShippingPayment(): ShippingPaymentData {
  const now = Date.now();
  return {
    storeAddress: null,
    storeLocations: [],
    provinces: FALLBACK_PROVINCES,
    countries: [{ iso2: "VN", name: "Vietnam", region: "Asia" }],
    banks: [],
    banksLoadFailed: false,
    updatedAt: new Date(now).toISOString(),
    version: 0,
    updatedBy: "",
    now: new Date(now).toISOString(),
    settings: {
      pickup: { ...DEFAULT_STORE_PICKUP, locationIds: [] },
      shopDelivery: { ...DEFAULT_SHOP_DELIVERY, branches: [], wardCodes: [] },
      partners: DEFAULT_SHIPPING_PARTNERS.map((partner) => ({ ...partner })),
      fallbackShipping: { ...DEFAULT_FALLBACK_SHIPPING },
      internationalShippingEnabled: false,
      internationalZones: DEFAULT_INTERNATIONAL_ZONES.map((zone) => ({ ...zone, countryCodes: [...zone.countryCodes] })),
      domesticPaymentEnabled: true,
      internationalPaymentEnabled: false,
      freeShipping: { enabled: true, threshold: 2_000_000, tailoredAlwaysFree: true },
      deliveryPause: null,
      methods: [
        { method: "BANK_TRANSFER", enabled: true, customerNote: "" },
        { method: "DEPOSIT", enabled: true, customerNote: "" },
        { method: "COD", enabled: true, customerNote: "" },
      ],
      cod: { maxOrderValue: 5_000_000, verifiedPhoneOnly: false },
      deposit: { percent: 30, requiredAbove: 4_000_000 },
      bank: {
        bankBin: "",
        bankName: "",
        accountNumber: "",
        accountName: "",
        branch: "",
        international: {
          swift: { ...DEFAULT_INTERNATIONAL_PAYMENT.swift },
          paypal: { ...DEFAULT_INTERNATIONAL_PAYMENT.paypal },
          cardGateway: { enabled: false },
        },
      },
      deadline: { remindAfterHours: 12, autoCancelAfterHours: 48 },
    },
  };
}

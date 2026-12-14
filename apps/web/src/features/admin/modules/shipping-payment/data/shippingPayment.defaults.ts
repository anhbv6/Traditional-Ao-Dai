import {
  type InternationalPaymentConfig,
  type InternationalShippingZone,
  type Province,
  type ShippingPaymentData,
} from "../types/shippingPayment.types";

/** 34 tỉnh / thành theo địa giới mới từ 07/2025 (kèm mã chuẩn Tổng cục Thống kê khớp provinces.open-api.vn v2) */
export const FALLBACK_PROVINCES: Province[] = (
  [
    ["HN", 1, "Hà Nội", "Thành phố Hà Nội", "NORTH"],
    ["HP", 31, "Hải Phòng", "Thành phố Hải Phòng", "NORTH"],
    ["QNI", 22, "Quảng Ninh", "Tỉnh Quảng Ninh", "NORTH"],
    ["BN", 24, "Bắc Ninh", "Tỉnh Bắc Ninh", "NORTH"],
    ["HY", 33, "Hưng Yên", "Tỉnh Hưng Yên", "NORTH"],
    ["NB", 37, "Ninh Bình", "Tỉnh Ninh Bình", "NORTH"],
    ["PT", 25, "Phú Thọ", "Tỉnh Phú Thọ", "NORTH"],
    ["TN", 19, "Thái Nguyên", "Tỉnh Thái Nguyên", "NORTH"],
    ["TQ", 8, "Tuyên Quang", "Tỉnh Tuyên Quang", "NORTH"],
    ["LS", 20, "Lạng Sơn", "Tỉnh Lạng Sơn", "NORTH"],
    ["CB", 4, "Cao Bằng", "Tỉnh Cao Bằng", "NORTH"],
    ["LC", 15, "Lào Cai", "Tỉnh Lào Cai", "NORTH"],
    ["SL", 14, "Sơn La", "Tỉnh Sơn La", "NORTH"],
    ["DB", 11, "Điện Biên", "Tỉnh Điện Biên", "NORTH"],
    ["LCH", 12, "Lai Châu", "Tỉnh Lai Châu", "NORTH"],
    ["TH", 38, "Thanh Hóa", "Tỉnh Thanh Hóa", "CENTRAL"],
    ["NA", 40, "Nghệ An", "Tỉnh Nghệ An", "CENTRAL"],
    ["HT", 42, "Hà Tĩnh", "Tỉnh Hà Tĩnh", "CENTRAL"],
    ["QT", 44, "Quảng Trị", "Tỉnh Quảng Trị", "CENTRAL"],
    ["HUE", 46, "Huế", "Thành phố Huế", "CENTRAL"],
    ["DN", 48, "Đà Nẵng", "Thành phố Đà Nẵng", "CENTRAL"],
    ["QNG", 51, "Quảng Ngãi", "Tỉnh Quảng Ngãi", "CENTRAL"],
    ["GL", 52, "Gia Lai", "Tỉnh Gia Lai", "CENTRAL"],
    ["KH", 56, "Khánh Hòa", "Tỉnh Khánh Hòa", "CENTRAL"],
    ["DL", 66, "Đắk Lắk", "Tỉnh Đắk Lắk", "CENTRAL"],
    ["LD", 68, "Lâm Đồng", "Tỉnh Lâm Đồng", "CENTRAL"],
    ["HCM", 79, "TP. Hồ Chí Minh", "Thành phố Hồ Chí Minh", "SOUTH"],
    ["DNA", 75, "Đồng Nai", "Tỉnh Đồng Nai", "SOUTH"],
    ["TNI", 80, "Tây Ninh", "Tỉnh Tây Ninh", "SOUTH"],
    ["CT", 92, "Cần Thơ", "Thành phố Cần Thơ", "SOUTH"],
    ["VL", 86, "Vĩnh Long", "Tỉnh Vĩnh Long", "SOUTH"],
    ["DT", 82, "Đồng Tháp", "Tỉnh Đồng Tháp", "SOUTH"],
    ["CM", 96, "Cà Mau", "Tỉnh Cà Mau", "SOUTH"],
    ["AG", 91, "An Giang", "Tỉnh An Giang", "SOUTH"],
  ] as const
).map(([code, apiCode, name, fullName, region]) => ({ code, apiCode, name, fullName, region }));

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
    note: "Recommended: transfer via Wise or Remitly directly to our VND account for lower fees.",
  },
  paypal: {
    enabled: false,
    account: "",
    note: "Please include the order code in the PayPal note.",
  },
  cardGateway: {
    enabled: false,
  },
};

export function initialShippingPayment(): ShippingPaymentData {
  const now = Date.now();
  return {
    provinces: FALLBACK_PROVINCES,
    countries: [{ iso2: "VN", name: "Vietnam", region: "Asia" }],
    banks: [],
    banksLoadFailed: false,
    updatedAt: new Date(now).toISOString(),
    version: 0,
    updatedBy: "",
    now: new Date(now).toISOString(),
    settings: {
      zones: [
        { id: "z-hcm", name: "Nội thành TP. Hồ Chí Minh", provinceCodes: ["HCM"], baseFee: 20_000, extraItemFee: 0, etaMinDays: 0, etaMaxDays: 1, carrierId: "c-shop", freeShipEligible: true },
        { id: "z-south", name: "Miền Nam", provinceCodes: ["DNA", "TNI", "CT", "VL", "DT", "CM", "AG"], baseFee: 30_000, extraItemFee: 5_000, etaMinDays: 1, etaMaxDays: 3, carrierId: "c-ghn", freeShipEligible: true },
        { id: "z-central", name: "Miền Trung & Tây Nguyên", provinceCodes: ["TH", "NA", "HT", "QT", "HUE", "DN", "QNG", "GL", "KH", "DL", "LD"], baseFee: 35_000, extraItemFee: 5_000, etaMinDays: 2, etaMaxDays: 4, carrierId: "c-ghn", freeShipEligible: true },
        { id: "z-north", name: "Miền Bắc", provinceCodes: ["HN", "HP", "QNI", "BN", "HY", "NB", "PT", "TN", "TQ", "LS", "CB"], baseFee: 35_000, extraItemFee: 5_000, etaMinDays: 3, etaMaxDays: 5, carrierId: "c-vtp", freeShipEligible: true },
        // Vùng cao — quê hương những thước vải của tiệm, đường xa nên không miễn phí theo ngưỡng
        { id: "z-highland", name: "Vùng cao Tây Bắc", provinceCodes: ["LC", "SL", "DB", "LCH"], baseFee: 55_000, extraItemFee: 10_000, etaMinDays: 4, etaMaxDays: 7, carrierId: "c-vtp", freeShipEligible: false },
      ],
      internationalShippingEnabled: false,
      internationalZones: DEFAULT_INTERNATIONAL_ZONES.map((zone) => ({ ...zone, countryCodes: [...zone.countryCodes] })),
      domesticPaymentEnabled: true,
      internationalPaymentEnabled: false,
      carriers: [
        { id: "c-shop", name: "Tiệm tự giao", kind: "SHOP_DELIVERY", isActive: true, note: "" },
        { id: "c-ghn", name: "Giao Hàng Nhanh", kind: "COURIER", isActive: true, note: "" },
        { id: "c-vtp", name: "Viettel Post", kind: "COURIER", isActive: true, note: "" },
        { id: "c-ghtk", name: "Giao Hàng Tiết Kiệm", kind: "COURIER", isActive: false, note: "" },
        { id: "c-pickup", name: "Nhận tại showroom", kind: "PICKUP", isActive: true, note: "" },
      ],
      freeShipping: { enabled: true, threshold: 2_000_000, tailoredAlwaysFree: true },
      fulfillment: {
        prepDays: 1,
        cutoffTime: "15:00",
        giftWrapEnabled: true,
        giftWrapFee: 30_000,
        pause: null,
      },
      methods: [
        { method: "BANK_TRANSFER", enabled: true, customerNote: "Quét mã VietQR — tiệm xác nhận đơn trong giờ làm việc." },
        { method: "DEPOSIT", enabled: true, customerNote: "Cọc trước, phần còn lại trả khi nhận áo." },
        { method: "COD", enabled: true, customerNote: "Kiểm tra áo trước khi trả tiền cho người giao." },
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

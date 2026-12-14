import { type PaymentMethod } from "@repo/shared/orders";

/** Vùng giao hàng: nhóm tỉnh / thành cùng mức phí và thời gian giao */
export interface ShippingZone {
  id: string;
  name: string;
  /** Mã tỉnh (địa giới mới từ 07/2025 — 34 tỉnh / thành) */
  provinceCodes: string[];
  /** Phí món đầu tiên */
  baseFee: number;
  /** Cộng thêm cho mỗi món từ món thứ hai (áo dài gấp nặng, hộp to) */
  extraItemFee: number;
  /** Số ngày giao sau khi đóng gói xong */
  etaMinDays: number;
  etaMaxDays: number;
  /** Đơn vị giao mặc định của vùng */
  carrierId: string;
  /** Vùng này có được miễn phí giao theo ngưỡng chung không (vùng xa thường không) */
  freeShipEligible: boolean;
}

export type CarrierKind = "COURIER" | "SHOP_DELIVERY" | "PICKUP";

export interface Carrier {
  id: string;
  name: string;
  kind: CarrierKind;
  isActive: boolean;
  /** Ghi chú nội bộ: giờ lấy hàng, đầu mối… */
  note: string;
}

export interface FreeShippingRule {
  enabled: boolean;
  /** Đơn từ mức này (tạm tính sau giảm giá) được miễn phí */
  threshold: number;
  /** Đơn có áo may đo luôn miễn phí giao (giá trị cao, giao một lần) */
  tailoredAlwaysFree: boolean;
}

export interface FulfillmentRule {
  /** Số ngày chuẩn bị hàng may sẵn trước khi giao */
  prepDays: number;
  /** Đặt trước giờ này (giờ tiệm) thì tính chuẩn bị từ hôm nay */
  cutoffTime: string;
  giftWrapEnabled: boolean;
  giftWrapFee: number;
  /** Tạm ngưng giao (Tết…) — null = không ngưng */
  pause: { from: string; to: string; message: string } | null;
}

export interface PaymentMethodConfig {
  method: PaymentMethod;
  enabled: boolean;
  /** Ghi chú khách thấy dưới tên phương thức ở trang thanh toán */
  customerNote: string;
}

export interface CodRule {
  /** Đơn vượt mức này không được COD (rủi ro boom hàng) — null = không giới hạn */
  maxOrderValue: number | null;
  /** Chỉ COD cho khách có tài khoản đã xác minh SĐT */
  verifiedPhoneOnly: boolean;
}

export interface DepositRule {
  /** % cọc mặc định, trong khoảng DEPOSIT_PERCENT_MIN–MAX */
  percent: number;
  /** Đơn may sẵn từ mức này cũng phải cọc thay vì COD — null = không áp */
  requiredAbove: number | null;
}

export interface InternationalSwiftConfig {
  enabled: boolean;
  /** Mã SWIFT/BIC chuẩn ISO 9362 (8 hoặc 11 ký tự) — tự gợi ý theo ngân hàng VietQR */
  swiftCode: string;
  /** Hướng dẫn chuyển khoản quốc tế cho khách (Wise, Remitly, phí chuyển…) */
  note: string;
}

export interface InternationalPaypalConfig {
  enabled: boolean;
  /** Email PayPal hoặc link paypal.me/... */
  account: string;
  /** Ghi chú hiển thị dưới tùy chọn PayPal */
  note: string;
}

export interface InternationalCardGatewayConfig {
  /** Cổng thẻ quốc tế (Visa / Mastercard / Apple Pay) — chưa kết nối */
  enabled: false;
}

export interface InternationalPaymentConfig {
  swift: InternationalSwiftConfig;
  paypal: InternationalPaypalConfig;
  cardGateway: InternationalCardGatewayConfig;
}

export interface BankAccount {
  bankBin: string;
  bankName: string;
  accountNumber: string;
  /** In hoa, không dấu — đúng như tên in trên app ngân hàng của khách */
  accountName: string;
  branch: string;
  international: InternationalPaymentConfig;
}

export interface PaymentDeadline {
  /** Nhắc khách sau N giờ chưa chuyển khoản */
  remindAfterHours: number;
  /** Tự hủy đơn chưa nhận tiền sau N giờ — null = không tự hủy */
  autoCancelAfterHours: number | null;
}

/** Vùng giao quốc tế: nhóm quốc gia (ISO-2, trừ VN) cùng mức phí và hãng chuyển phát quốc tế */
export interface InternationalShippingZone {
  id: string;
  name: string;
  /** Mã quốc gia ISO-2 viết hoa (VD: US, AU, JP, FR — không gồm VN) */
  countryCodes: string[];
  baseFee: number;
  extraItemFee: number;
  etaMinDays: number;
  etaMaxDays: number;
  /** Hãng chuyển phát quốc tế (VD: DHL Express, VNPost EMS, FedEx) */
  carrierName: string;
  freeShipEligible: boolean;
}

export interface ShippingPaymentSettings {
  zones: ShippingZone[];
  /** Bật giao hàng quốc tế (mô hình lai: VN 34 tỉnh/xã + quốc tế theo quốc gia) */
  internationalShippingEnabled: boolean;
  internationalZones: InternationalShippingZone[];
  /** Bật thêm cấu hình thanh toán Việt Nam (khi dùng ngôn ngữ quốc tế) */
  domesticPaymentEnabled: boolean;
  /** Bật thêm cấu hình thanh toán quốc tế (khi dùng ngôn ngữ tiếng Việt) */
  internationalPaymentEnabled: boolean;
  carriers: Carrier[];
  freeShipping: FreeShippingRule;
  fulfillment: FulfillmentRule;
  methods: PaymentMethodConfig[];
  cod: CodRule;
  deposit: DepositRule;
  bank: BankAccount;
  deadline: PaymentDeadline;
}

export interface Province {
  code: string;
  /** Mã số chuẩn Tổng cục Thống kê (khớp provinces.open-api.vn/api/v2) */
  apiCode: number;
  name: string;
  fullName: string;
  /** Miền — để gom nhanh khi chọn tỉnh cho vùng */
  region: "NORTH" | "CENTRAL" | "SOUTH";
}

export interface WardOption {
  code: number;
  name: string;
  divisionType: string;
}

export interface CountryOption {
  /** Mã quốc gia ISO-2 viết hoa (VN, US, AU, JP…) */
  iso2: string;
  name: string;
  region: string;
}

export interface StateOption {
  iso2: string;
  name: string;
}

export interface CityOption {
  name: string;
}

export interface BankOption {
  bin: string;
  code: string;
  name: string;
  fullName: string;
  swiftCode: string | null;
  logo: string | null;
}

export interface ShippingPaymentData {
  version: number;
  settings: ShippingPaymentSettings;
  provinces: Province[];
  /** Danh sách quốc gia trên thế giới từ @countrystatecity/countries (Việt Nam đứng đầu) */
  countries: CountryOption[];
  /** Danh sách ngân hàng chuẩn NAPAS 100% từ API VietQR */
  banks: BankOption[];
  banksLoadFailed: boolean;
  updatedAt: string;
  updatedBy: string;
  now: string;
}

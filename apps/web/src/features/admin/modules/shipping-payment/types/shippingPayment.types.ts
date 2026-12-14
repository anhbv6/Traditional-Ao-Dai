import { type PaymentMethod } from "@repo/shared/orders";

export const SHIPPING_PARTNER_CODES = ["GHN", "GHTK", "VIETTEL_POST"] as const;
export type ShippingPartnerCode = (typeof SHIPPING_PARTNER_CODES)[number];

/** Nhận hàng trực tiếp tại tiệm (dùng danh sách cơ sở từ Thiết lập chung) */
export interface StorePickupConfig {
  enabled: boolean;
  /** Danh sách ID cơ sở áp dụng nhận tại tiệm (rỗng = áp dụng tất cả cơ sở) */
  locationIds: string[];
  /** Ghi chú hiển thị cho khách (VD: khuyến khích đặt lịch thử đồ trước) */
  note: string;
}

/** Cấu hình tiệm tự giao cho từng cơ sở cụ thể */
export interface ShopDeliveryBranchRule {
  locationId: string;
  enabled: boolean;
  /** Mã tỉnh/thành của cơ sở (tự đồng bộ từ Thiết lập chung) */
  provinceCode: string;
  /** Danh sách mã Phường/Xã áp dụng tiệm tự giao — rỗng = áp dụng toàn tỉnh của cơ sở */
  wardCodes: number[];
  /** Phí giao cố định món đầu tiên */
  fee: number;
  /** Phụ phí mỗi món thêm */
  extraItemFee: number;
  etaMinDays: number;
  etaMaxDays: number;
  freeShipEligible: boolean;
  note: string;
}

/** Tiệm tự giao (cách gọn & miễn phí: đồng bộ số lượng theo danh sách cơ sở ở Thiết lập chung) */
export interface ShopDeliveryConfig {
  enabled: boolean;
  /** Cấu hình riêng cho từng cơ sở hiện có */
  branches: ShopDeliveryBranchRule[];
  /** Trường dự phòng tương thích ngược với bản ghi cũ trước khi hỗ trợ nhiều cơ sở */
  provinceCode: string;
  wardCodes: number[];
  fee: number;
  extraItemFee: number;
  etaMinDays: number;
  etaMaxDays: number;
  freeShipEligible: boolean;
  note: string;
}

/** Cấu hình kết nối 1 hãng vận chuyển bên thứ 3 được hệ thống hỗ trợ sẵn */
export interface ShippingPartnerConfig {
  code: ShippingPartnerCode;
  enabled: boolean;
  /** Tên cửa hàng đã đăng ký trên cổng đối tác (giúp đối chiếu nhanh) */
  shopName: string;
  /** Mã ShopId (GHN) hoặc mã kho GROUPADDRESS_ID (Viettel Post); GHTK để trống */
  shopId: string;
  /** Token đã được che ở server (VD: ••••7f2a) — không bao giờ trả token thật về trình duyệt */
  tokenMasked: string;
  /** Cờ cho biết server đang lưu token kết nối của hãng này */
  hasToken: boolean;
  /** Chế độ Sandbox (thử nghiệm) hay Production */
  sandbox: boolean;
  /** Ghi chú nội bộ: giờ lấy hàng, đầu mối… */
  note: string;
}

/** Phí giao tiêu chuẩn dự phòng (khi chưa nối API hãng hoặc API hãng lỗi/timeout) + cân nặng mặc định */
export interface FallbackShippingConfig {
  /** Khối lượng mặc định 1 sản phẩm (gram) gửi sang API hãng khi sản phẩm chưa nhập riêng */
  defaultWeightGrams: number;
  baseFee: number;
  extraItemFee: number;
  etaMinDays: number;
  etaMaxDays: number;
  freeShipEligible: boolean;
}

/** Bản cập nhật token gửi 1 chiều từ client lên server (string = lưu mới, null = xóa, undefined = giữ nguyên) */
export type PartnerTokenUpdates = Partial<Record<ShippingPartnerCode, string | null>>;

/** Tóm tắt một cơ sở đọc từ StorefrontSettings.brand.locations */
export interface StoreLocationSummary {
  id: string;
  nameVi: string;
  nameEn: string;
  provinceCode: string;
  provinceName: string;
  addressVi: string;
  addressEn: string;
  isPrimary: boolean;
}

/** Tóm tắt địa chỉ cửa hàng đọc từ StorefrontSettings (nguồn sự thật duy nhất) */
export interface StoreAddressSummary {
  nameVi: string;
  nameEn: string;
  addressVi: string;
  addressEn: string;
  workingHoursVi: string;
  workingHoursEn: string;
  hotline: string;
}

export interface FreeShippingRule {
  enabled: boolean;
  /** Đơn từ mức này (tạm tính sau giảm giá) được miễn phí */
  threshold: number;
  /** Đơn có áo may đo luôn miễn phí giao (giá trị cao, giao một lần) */
  tailoredAlwaysFree: boolean;
}

/** Tạm ngưng giao hàng theo khoảng ngày (dịp Tết, lễ lớn…) */
export interface DeliveryPauseRule {
  from: string;
  to: string;
  message: string;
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
  pickup: StorePickupConfig;
  shopDelivery: ShopDeliveryConfig;
  partners: ShippingPartnerConfig[];
  fallbackShipping: FallbackShippingConfig;
  /** Bật giao hàng quốc tế (3–4 khu vực lớn, gửi thủ công) */
  internationalShippingEnabled: boolean;
  internationalZones: InternationalShippingZone[];
  /** Bật thêm cấu hình thanh toán Việt Nam (khi dùng ngôn ngữ quốc tế) */
  domesticPaymentEnabled: boolean;
  /** Bật thêm cấu hình thanh toán quốc tế (khi dùng ngôn ngữ tiếng Việt) */
  internationalPaymentEnabled: boolean;
  freeShipping: FreeShippingRule;
  /** Tạm ngưng giao hàng (Tết / lễ) — null = đang giao bình thường */
  deliveryPause: DeliveryPauseRule | null;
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
  /** Miền */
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
  /** Địa chỉ cửa hàng đọc từ StorefrontSettings để hiển thị đồng bộ */
  storeAddress: StoreAddressSummary | null;
  /** Danh sách cơ sở đọc từ StorefrontSettings.brand.locations để chọn nhiều điểm nhận tại tiệm */
  storeLocations: StoreLocationSummary[];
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

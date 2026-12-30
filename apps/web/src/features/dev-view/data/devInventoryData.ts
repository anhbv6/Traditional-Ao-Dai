import type {
  DevArea,
  DevFlatWorkItem,
  DevPriority,
  DevScreenItem,
  DevScreenStatus,
  DevTrack,
  DevWorkItem,
} from "../types/devView.types";

export const DEV_AREAS: Record<DevArea, { label: string; short: string }> = {
  storefront: { label: "Storefront (Khách hàng)", short: "Storefront" },
  auth: { label: "Xác thực (Auth)", short: "Auth" },
  admin: { label: "Khu Quản trị (Admin)", short: "Admin" },
  infra: { label: "Hạ tầng, Tích hợp & QA", short: "Hạ tầng" },
};

export const DEV_STATUS_META: Record<
  DevScreenStatus,
  { label: string; dotClass: string; badgeClass: string; barClass: string }
> = {
  done: {
    label: "Hoàn thiện",
    dotClass: "bg-emerald-500",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    barClass: "bg-emerald-500",
  },
  partial: {
    label: "Cần bổ sung",
    dotClass: "bg-amber-500",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    barClass: "bg-amber-500",
  },
  mock: {
    label: "Còn Mock / Local",
    dotClass: "bg-violet-500",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-800",
    barClass: "bg-violet-500",
  },
  missing: {
    label: "Chưa làm",
    dotClass: "bg-rose-500",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
    barClass: "bg-rose-500",
  },
};

export const DEV_TRACK_META: Record<
  DevTrack,
  { label: string; title: string; dotClass: string; textClass: string; barClass: string }
> = {
  fe: {
    label: "FE",
    title: "Frontend (Giao diện & Luồng)",
    dotClass: "bg-sky-500",
    textClass: "text-sky-700",
    barClass: "bg-sky-500",
  },
  be: {
    label: "BE",
    title: "Backend (API, DB & Tích hợp)",
    dotClass: "bg-indigo-500",
    textClass: "text-indigo-700",
    barClass: "bg-indigo-500",
  },
  cms: {
    label: "CMS",
    title: "CMS (Quản trị nội dung & Cấu hình)",
    dotClass: "bg-teal-500",
    textClass: "text-teal-700",
    barClass: "bg-teal-500",
  },
};

export const DEV_PRIORITY_META: Record<DevPriority, { label: string; dotClass: string; textClass: string }> = {
  high: { label: "Cao", dotClass: "bg-rose-500", textClass: "text-rose-700" },
  medium: { label: "Trung bình", dotClass: "bg-amber-500", textClass: "text-amber-700" },
  low: { label: "Thấp", dotClass: "bg-zinc-400", textClass: "text-zinc-500" },
};

const ok = (id: string, text: string): DevWorkItem => ({ id, completed: true, text });
const todo = (id: string, priority: DevPriority, text: string): DevWorkItem => ({
  id,
  completed: false,
  priority,
  text,
});

/**
 * Danh mục kiểm kê toàn bộ 49 hạng mục của dự án Thiên Canh:
 * - Mỗi hạng mục ghi đủ cả việc ĐÃ HOÀN THÀNH ổn thỏa lẫn việc CÒN CẦN LÀM chia theo 3 đầu mục FE · BE · CMS.
 * - Đối chiếu trực tiếp từ 54 model DB, 11 module BE, 24 module Admin, 27 route Storefront và 4 route Auth.
 */
export const DEV_SCREENS: DevScreenItem[] = [
  // ─── STOREFRONT ──────────────────────────────────────────────────────────────
  {
    id: "sf-home",
    area: "storefront",
    group: "Khám phá & Mua sắm",
    name: "Trang chủ",
    route: "/[locale]",
    href: "/",
    status: "partial",
    dataSource: "API thật (/api/products, /api/cms/articles, /api/cms/store-reviews) + i18n tĩnh",
    summary: "Trình diễn thương hiệu, 4 bộ sưu tập nổi bật, sản phẩm bán chạy, đánh giá khách hàng và bài viết mới.",
    features: [
      "Server Component tải song song BST nổi bật, sản phẩm, đánh giá cửa hàng và bài viết từ DB",
      "Bố cục kể chuyện theo khối kèm thanh điều hướng nhanh (HomeStageNav)",
      "Áp dụng giao diện theo mùa / sự kiện và thanh thông báo từ Thiết lập chung",
    ],
    work: {
      fe: [
        ok("sf-home-fe-ok1", "Dựng layout 8 chặng trang chủ, responsive đầy đủ và điều hướng theo khối"),
        ok("sf-home-fe-ok2", "Nối dữ liệu thật cho Bộ sưu tập nổi bật, Bán chạy, Đánh giá ghim và Tin tức"),
        todo("sf-home-fe-1", "low", "Xóa import/fallback dữ liệu mock cũ còn sót ở ArticleNews"),
      ],
      be: [
        ok("sf-home-be-ok1", "Cung cấp API công khai /api/products, /api/cms/articles, /api/cms/store-reviews và /api/cms/settings"),
      ],
      cms: [
        ok("sf-home-cms-ok1", "Đồng bộ tối đa 4 BST ghim, 6 đánh giá ghim và chủ đề theo mùa từ Admin"),
        todo("sf-home-cms-1", "medium", "Quản trị động ảnh Hero Slider, câu khẩu hiệu và 3 số liệu nổi bật từ Thiết lập chung"),
      ],
    },
  },
  {
    id: "sf-products",
    area: "storefront",
    group: "Khám phá & Mua sắm",
    name: "Danh sách & Tìm kiếm sản phẩm",
    route: "/[locale]/products",
    href: "/products",
    status: "partial",
    dataSource: "API thật (/api/products, /api/products/filters, /api/search)",
    summary: "Duyệt toàn bộ sản phẩm theo bộ sưu tập, danh mục, đặc tính thiết kế, khoảng giá và tìm kiếm từ khóa.",
    features: [
      "Lọc đa chiều theo nhóm hàng, màu sắc, chất liệu, đặc tính thiết kế và bộ sưu tập",
      "Tìm kiếm tức thì + ghi nhận từ khóa phổ biến (/api/search/track)",
      "Hiển thị giá gốc, giá sale đang chạy và trạng thái còn hàng / may đo",
    ],
    work: {
      fe: [
        ok("sf-prod-fe-ok1", "Nối bộ lọc đa chiều, phân trang, sắp xếp và thanh tìm kiếm với API thật"),
        ok("sf-prod-fe-ok2", "Hiển thị giá khuyến mãi theo đợt SaleEvent và thẻ sản phẩm đổi ảnh khi hover"),
        todo("sf-prod-fe-1", "low", "Dọn các file dữ liệu mock cũ trong features/products/data/ không còn dùng"),
      ],
      be: [
        ok("sf-prod-be-ok1", "Xây module /api/products, /api/products/filters và /api/search + /track đọc Prisma"),
      ],
      cms: [
        ok("sf-prod-cms-ok1", "Tự động hiển thị các nhóm đặc tính thiết kế có bật showInFilter từ Admin"),
      ],
    },
  },
  {
    id: "sf-product-detail",
    area: "storefront",
    group: "Khám phá & Mua sắm",
    name: "Chi tiết sản phẩm & Đánh giá",
    route: "/[locale]/products/[slug]",
    status: "done",
    dataSource: "API thật (/api/products/:slug & /reviews)",
    summary: "Xem ảnh theo màu, chọn biến thể màu/size hoặc đặt may đo, tư vấn size và đọc/viết đánh giá.",
    features: [
      "Chọn màu sắc đổi bộ ảnh tương ứng, chọn size may sẵn hoặc mở bảng tư vấn size / bigsize",
      "Nút may đo nhanh (QuickTailorDrawer) và thêm trực tiếp vào giỏ hàng",
      "Gửi đánh giá kèm tối đa 5 ảnh, phản hồi 1 cấp và bình chọn hữu ích",
    ],
    work: {
      fe: [
        ok("sf-pd-fe-ok1", "Thư viện ảnh theo màu, chọn biến thể SKU, tư vấn size và drawer may đo nhanh"),
        ok("sf-pd-fe-ok2", "Luồng viết đánh giá upload tối đa 5 ảnh lên Cloudinary, phản hồi 1 cấp và vote"),
      ],
      be: [
        ok("sf-pd-be-ok1", "Endpoint chi tiết SP kèm giá sale hiệu lực, bảng size kế thừa và tồn kho thật"),
        ok("sf-pd-be-ok2", "Đầy đủ CRUD đánh giá/phản hồi/vote có kiểm tra xác thực đã mua (đơn DELIVERED)"),
      ],
      cms: [
        ok("sf-pd-cms-ok1", "Đồng bộ bảng size, thông số chất liệu, bảo quản và tự xóa cache catalog khi Admin sửa"),
      ],
    },
  },
  {
    id: "sf-bespoke",
    area: "storefront",
    group: "Khám phá & Mua sắm",
    name: "Áo dài thiết kế riêng (May đo)",
    route: "/[locale]/custom",
    href: "/custom",
    status: "partial",
    dataSource: "Báo giá @repo/shared/bespoke + Đặt hàng /api/orders + Nháp localStorage",
    summary: "Cho phép khách tự phối kiểu cổ, tay, tà, vải, thêu tay và nhập số đo để đặt may riêng.",
    features: [
      "Cấu hình từng bộ phận áo dài và tính báo giá tự động khớp server",
      "Nhập bộ số đo cơ thể có kiểm tra ngưỡng hợp lệ và nhận diện bigsize",
      "Đặt hàng qua API thật (server luôn báo giá lại từ cấu hình, không tin giá client)",
    ],
    work: {
      fe: [
        ok("sf-bespoke-fe-ok1", "Trình phối áo dài may đo từng bước, kiểm tra ngưỡng số đo và lưu nháp localStorage"),
        todo("sf-bespoke-fe-1", "medium", "Nạp sẵn hồ sơ số đo từ tài khoản đã đăng nhập thay vì chỉ dùng localStorage"),
      ],
      be: [
        ok("sf-bespoke-be-ok1", "Hàm quoteBespoke dùng chung ở @repo/shared/bespoke, server tự tính lại giá & phụ phí bigsize"),
        todo("sf-bespoke-be-1", "medium", "Mở API lấy & lưu hồ sơ số đo (UserMeasurement) để dùng chung với /custom và /profile"),
      ],
      cms: [
        todo("sf-bespoke-cms-1", "low", "Cho phép cấu hình bảng giá tùy chọn may đo (bespoke) từ Admin thay vì cố định trong code"),
      ],
    },
  },
  {
    id: "sf-fabrics",
    area: "storefront",
    group: "Khám phá & Mua sắm",
    name: "Thư viện chất liệu vải",
    route: "/[locale]/fabrics",
    href: "/fabrics",
    status: "done",
    dataSource: "API thật (/api/materials)",
    summary: "Giới thiệu các dòng vải của tiệm kèm bảng màu, xuất xứ, thành phần sợi, 5 chỉ số cảm quan và cách bảo quản.",
    features: [
      "Hiển thị chất liệu đã công khai từ Admin kèm ảnh mẫu từng màu",
      "Xem 5 thanh đo độ co giãn/dày/rủ/mỏng/bóng, mùa phù hợp và nhãn hướng dẫn giặt là",
      "Liên kết trực tiếp tới sản phẩm sử dụng chất liệu tương ứng",
    ],
    work: {
      fe: [
        ok("sf-fab-fe-ok1", "Trang thư viện vải lọc theo mùa/tính chất, trượt bảng màu và xem thẻ bảo quản"),
      ],
      be: [
        ok("sf-fab-be-ok1", "Endpoint GET /api/materials chỉ trả chất liệu PUBLISHED kèm thông số & màu sắc chuẩn"),
      ],
      cms: [
        ok("sf-fab-cms-ok1", "Quản trị đầy đủ tại Admin Chất liệu vải, tự xóa cache tag fabrics khi cập nhật"),
      ],
    },
  },
  {
    id: "sf-cart",
    area: "storefront",
    group: "Giỏ hàng & Thanh toán",
    name: "Giỏ hàng",
    route: "/[locale]/cart",
    href: "/cart",
    status: "mock",
    dataSource: "100% localStorage (cartStore) — chưa có API giỏ hàng DB",
    summary: "Quản lý sản phẩm đã chọn, tăng giảm số lượng, chọn quà/ghi chú và xem tạm tính trước khi thanh toán.",
    features: [
      "Thêm, sửa số lượng, xóa sản phẩm may sẵn và áo may đo",
      "Nhập mã giảm giá tạm ở client (hiện server chỉ áp thật ở bước checkout)",
    ],
    work: {
      fe: [
        ok("sf-cart-fe-ok1", "Giao diện giỏ hàng Zustand persist (skipHydration), hỗ trợ cả hàng may sẵn & may đo"),
        todo("sf-cart-fe-1", "high", "Đồng bộ giỏ hàng với API khi đã đăng nhập và gộp giỏ khách vãng lai sau khi login"),
        todo("sf-cart-fe-2", "high", "Thay mã giảm giá demo ở client bằng gọi API xác thực voucher thật"),
      ],
      be: [
        ok("sf-cart-be-ok1", "Đã thiết kế sẵn bảng Cart & CartItem trong Prisma schema"),
        todo("sf-cart-be-1", "high", "Xây module Cart API (GET/POST/PATCH/DELETE /api/cart + merge) dùng bảng Cart & CartItem"),
        todo("sf-cart-be-2", "medium", "Mở endpoint kiểm tra mã voucher độc lập (/api/vouchers/validate) cho trang giỏ"),
      ],
      cms: [],
    },
  },
  {
    id: "sf-checkout",
    area: "storefront",
    group: "Giỏ hàng & Thanh toán",
    name: "Thanh toán & Trang cảm ơn",
    route: "/[locale]/checkout, /checkout/thank-you",
    href: "/checkout",
    status: "partial",
    dataSource: "API thật (/api/orders, /api/orders/quote, /api/cms/settings)",
    summary: "Tính phí giao hàng, áp mã giảm giá, chọn COD/Chuyển khoản/Đặt cọc may đo và tạo đơn kèm mã VietQR.",
    features: [
      "Báo giá đơn từ server (chặn COD 100% cho đơn may đo, tính cọc 30–50%)",
      "Chọn tỉnh/phường theo địa giới mới 34 tỉnh và nạp địa chỉ đã lưu",
      "Trang cảm ơn hiện QR chuyển khoản (THIENCANH <mã>), link theo dõi và tạo tài khoản gắn đơn",
    ],
    work: {
      fe: [
        ok("sf-chk-fe-ok1", "Form đặt hàng 34 tỉnh, nạp địa chỉ lưu, gọi báo giá thật và chặn COD với đơn may đo"),
        ok("sf-chk-fe-ok2", "Trang cảm ơn hiển thị VietQR động theo chính sách Admin và tạo tài khoản gắn đơn"),
        todo("sf-chk-fe-1", "medium", "Tự động kiểm tra trạng thái thanh toán sau khi khách quét VietQR"),
      ],
      be: [
        ok("sf-chk-be-ok1", "POST /api/orders & /quote tính lại toàn bộ giá/sale/voucher/ship/cọc, giữ tồn kho có hạn và tạo Magic Link"),
        ok("sf-chk-be-ok2", "Job định kỳ tự nhả tồn kho giữ chỗ cho đơn quá hạn thanh toán (expireUnpaidReservations)"),
        todo("sf-chk-be-1", "high", "Tích hợp webhook ngân hàng (Casso / SePay) tự đối soát chuyển khoản theo nội dung THIENCANH <mã>"),
      ],
      cms: [
        ok("sf-chk-cms-ok1", "Đọc động vùng giao, miễn phí ship, tài khoản VietQR và tỷ lệ cọc từ Admin Vận chuyển & Thanh toán"),
      ],
    },
  },
  {
    id: "sf-wishlist",
    area: "storefront",
    group: "Giỏ hàng & Thanh toán",
    name: "Sản phẩm yêu thích",
    route: "/[locale]/wishlist",
    href: "/wishlist",
    status: "mock",
    dataSource: "100% localStorage (wishlistStore)",
    summary: "Lưu lại các mẫu áo dài khách thích để xem lại và chuyển nhanh vào giỏ hàng.",
    features: [
      "Thêm/bỏ yêu thích từ thẻ sản phẩm và trang chi tiết",
      "Hiển thị danh sách đã lưu trên trình duyệt hiện tại",
    ],
    work: {
      fe: [
        ok("sf-wish-fe-ok1", "Nút lưu yêu thích trên toàn site và trang danh sách đọc từ wishlistStore"),
        todo("sf-wish-fe-1", "medium", "Kết nối API wishlist khi khách đăng nhập và đồng bộ danh sách đã lưu cục bộ"),
      ],
      be: [
        todo("sf-wish-be-1", "medium", "Thêm bảng Wishlist trong Prisma và các endpoint GET/POST/DELETE /api/user/wishlist"),
      ],
      cms: [],
    },
  },
  {
    id: "sf-my-orders",
    area: "storefront",
    group: "Đơn hàng & Hậu mãi",
    name: "Đơn hàng của tôi & Sổ địa chỉ",
    route: "/[locale]/my-orders, /[orderCode], /addresses",
    href: "/my-orders",
    status: "partial",
    dataSource: "API thật (/api/orders/me, /api/user/addresses)",
    summary: "Xem lịch sử mua hàng theo trạng thái, chi tiết tiến độ may đo từng áo và quản lý sổ địa chỉ giao hàng.",
    features: [
      "Lọc đơn theo vòng đời, xem chi tiết thanh toán, số đo và ảnh tiến độ từ xưởng may",
      "Liên kết đơn vãng lai thủ công bằng mã đơn + OTP",
      "Thêm/sửa/xóa và đặt địa chỉ giao hàng mặc định",
    ],
    work: {
      fe: [
        ok("sf-ord-fe-ok1", "Danh sách đơn có bộ lọc giai đoạn, trang chi tiết kèm timeline 5 bước may & ảnh xưởng"),
        ok("sf-ord-fe-ok2", "Quản lý sổ địa chỉ giao hàng và luồng liên kết đơn khách vãng lai"),
        todo("sf-ord-fe-1", "medium", "Bỏ cấp quận/huyện trên form sổ địa chỉ (đồng bộ địa giới 2 cấp tỉnh + xã/phường từ 07/2025)"),
      ],
      be: [
        ok("sf-ord-be-ok1", "API /api/orders/me, /me/:orderCode, /link và CRUD /api/user/addresses có kiểm tra chủ sở hữu"),
        todo("sf-ord-be-1", "medium", "Tự động gắn đơn khách vãng lai cũ theo SĐT/email đã xác minh khi khách đăng nhập"),
        todo("sf-ord-be-2", "low", "Cập nhật schema UserAddress theo địa giới mới (bỏ cột district bắt buộc)"),
      ],
      cms: [],
    },
  },
  {
    id: "sf-track",
    area: "storefront",
    group: "Đơn hàng & Hậu mãi",
    name: "Tra cứu đơn & Magic Link",
    route: "/[locale]/track-order, /orders/track",
    href: "/track-order",
    status: "done",
    dataSource: "API thật (/api/orders/lookup, /api/orders/track/*)",
    summary: "Cho khách không đăng nhập tra cứu đơn hàng bằng mã đơn hoặc link bảo mật, xem 5 bước may và cập nhật thông tin.",
    features: [
      "Tra cứu nhanh bằng mã TC-YYMM-XXXX + SĐT/Email",
      "Mở trực tiếp bằng Magic Link bảo mật (hash token có thời hạn)",
      "Xác minh OTP để sửa địa chỉ giao hoặc bổ sung số đo trước khi cắt vải",
    ],
    work: {
      fe: [
        ok("sf-trk-fe-ok1", "Hai màn tra cứu theo mã đơn và theo Magic Link kèm timeline may đo 5 bước"),
        ok("sf-trk-fe-ok2", "Luồng xác minh OTP ngay trên trang để sửa địa chỉ hoặc bổ sung số đo"),
      ],
      be: [
        ok("sf-trk-be-ok1", "API /lookup, /track, /track/otp, /track/verify, PATCH /address & /measurements có rate-limit"),
        ok("sf-trk-be-ok2", "Token Magic Link chỉ lưu hash trong OrderAccessToken, tự kiểm tra hạn & thu hồi"),
      ],
      cms: [],
    },
  },
  {
    id: "sf-after-sales",
    area: "storefront",
    group: "Đơn hàng & Hậu mãi",
    name: "Bảo hành, sửa áo & đổi trả",
    route: "/[locale]/alterations-returns",
    href: "/alterations-returns",
    status: "done",
    dataSource: "API thật (/api/orders/after-sales)",
    summary: "Khách gửi yêu cầu chỉnh sửa số đo, bảo hành hoặc đổi trả kèm ảnh minh chứng để đồng bộ về Admin.",
    features: [
      "Kiểm tra điều kiện bảo hành/đổi trả theo từng sản phẩm trong đơn",
      "Gửi yêu cầu trực tiếp tạo ReturnTicket trên bàn tiếp nhận Admin",
    ],
    work: {
      fe: [
        ok("sf-as-fe-ok1", "Form chọn đơn, loại dịch vụ (sửa áo/bảo hành/đổi/trả), đính kèm ảnh và mô tả lỗi"),
      ],
      be: [
        ok("sf-as-be-ok1", "POST /api/orders/after-sales kiểm tra chính sách & hạn ngày, tạo ReturnTicket + ReturnTicketEvent"),
      ],
      cms: [
        ok("sf-as-cms-ok1", "Hiển thị thông tin liên hệ/chính sách chi nhánh đồng bộ từ StorefrontSettings"),
      ],
    },
  },
  {
    id: "sf-profile",
    area: "storefront",
    group: "Tài khoản khách hàng",
    name: "Hồ sơ cá nhân, Số đo & Bảo mật",
    route: "/[locale]/profile, /profile/security",
    href: "/profile",
    status: "partial",
    dataSource: "API thật (/api/user/*) + Hồ sơ số đo còn localStorage/mock",
    summary: "Cập nhật thông tin cá nhân, xác minh email/SĐT, đổi mật khẩu, liên kết Google, quản lý phiên và số đo cơ thể.",
    features: [
      "Sửa tên, ảnh đại diện, ngày sinh, giới tính và xác minh Email / SĐT qua mã 6 số",
      "Đổi mật khẩu, liên kết/gỡ Google, xem và thu hồi phiên đăng nhập ở thiết bị khác",
      "Lưu nhiều bộ hồ sơ số đo cơ thể (hiện đang lưu cục bộ)",
    ],
    work: {
      fe: [
        ok("sf-prof-fe-ok1", "Cập nhật hồ sơ, upload avatar, xác minh email/SĐT, đổi MK, liên kết Google & quản lý thiết bị"),
        todo("sf-prof-fe-1", "high", "Chuyển measurementStore từ localStorage/mock sang gọi API thật"),
      ],
      be: [
        ok("sf-prof-be-ok1", "Đầy đủ API /api/user/* (profile, change-password, email/phone verify, social link, sessions lọc idle 8h)"),
        ok("sf-prof-be-ok2", "Đã có sẵn bảng UserMeasurement trong Prisma schema"),
        todo("sf-prof-be-1", "high", "Tạo CRUD API /api/user/measurements trên bảng UserMeasurement"),
      ],
      cms: [],
    },
  },
  {
    id: "sf-profile-extra",
    area: "storefront",
    group: "Tài khoản khách hàng",
    name: "Thanh toán & Cài đặt tài khoản",
    route: "/[locale]/profile/payment, /profile/settings",
    href: "/profile/payment",
    status: "mock",
    dataSource: "Mock (useManagePayment) + cài đặt cục bộ",
    summary: "Quản lý tài khoản nhận hoàn tiền / phương thức thanh toán ưu tiên và tùy chọn hiển thị/thông báo.",
    features: [
      "Giao diện danh sách tài khoản ngân hàng / phương thức thanh toán đã lưu (dữ liệu mock)",
      "Tùy chọn ngôn ngữ và cài đặt cá nhân",
    ],
    work: {
      fe: [
        ok("sf-pay-fe-ok1", "Khung giao diện quản lý tài khoản thanh toán và màn cài đặt ngôn ngữ/hiển thị"),
        todo("sf-pay-fe-1", "low", "Nối màn /profile/payment với API lưu tài khoản nhận hoàn tiền thật (hoặc ẩn nếu chưa dùng)"),
      ],
      be: [
        todo("sf-pay-be-1", "low", "Bổ sung API lưu tài khoản nhận hoàn tiền / tùy chọn nhận thông báo người dùng"),
      ],
      cms: [],
    },
  },
  {
    id: "sf-notifications",
    area: "storefront",
    group: "Tài khoản khách hàng",
    name: "Trung tâm thông báo",
    route: "/[locale]/notifications",
    href: "/notifications",
    status: "mock",
    dataSource: "100% mock (mockNotifications + localStorage)",
    summary: "Hiển thị thông báo cập nhật trạng thái đơn hàng, công đoạn may đo, lịch hẹn và khuyến mãi cho khách.",
    features: ["Danh sách thông báo, lọc chưa đọc và đánh dấu đã đọc trên giao diện"],
    work: {
      fe: [
        ok("sf-noti-fe-ok1", "Giao diện trung tâm thông báo, bộ lọc chưa đọc và thao tác đánh dấu đã đọc"),
        todo("sf-noti-fe-1", "medium", "Thay notificationStore mock bằng API thông báo thật + chấm đỏ trên header"),
      ],
      be: [
        todo("sf-noti-be-1", "medium", "Thêm model Notification + API GET/PATCH /api/notifications và tự tạo thông báo khi đơn/may đo/hoàn trả đổi bước"),
      ],
      cms: [],
    },
  },
  {
    id: "sf-news",
    area: "storefront",
    group: "Nội dung & Hỗ trợ",
    name: "Tin tức / Tạp chí Thiên Canh",
    route: "/[locale]/news, /news/[slug]",
    href: "/news",
    status: "partial",
    dataSource: "API thật (/api/cms/articles) + còn file mock dự phòng",
    summary: "Đọc bài viết về áo dài, chất liệu, văn hóa; đánh giá bài hữu ích và thảo luận bình luận 1 cấp.",
    features: [
      "Danh sách bài viết theo chuyên mục, bài nổi bật và chi tiết bài viết có mục lục",
      "Đánh giá bài viết hữu ích, gửi bình luận, thích/không thích và xóa bình luận của mình",
    ],
    work: {
      fe: [
        ok("sf-news-fe-ok1", "Trang danh sách + chi tiết bài viết có mục lục, bình luận 1 cấp, vote và feedback hữu ích"),
        todo("sf-news-fe-1", "low", "Gỡ bỏ hoàn toàn các file mockArticles.ts / articleContent.ts fallback cũ"),
      ],
      be: [
        ok("sf-news-be-ok1", "API /api/cms/articles, /:slug, /feedback, /comments, /vote hoạt động đầy đủ"),
      ],
      cms: [
        ok("sf-news-cms-ok1", "Biên tập bài viết, chuyên mục và kiểm duyệt bình luận đồng bộ từ Admin CMS"),
      ],
    },
  },
  {
    id: "sf-faqs",
    area: "storefront",
    group: "Nội dung & Hỗ trợ",
    name: "Câu hỏi thường gặp (FAQs)",
    route: "/[locale]/faqs",
    href: "/faqs",
    status: "done",
    dataSource: "API thật (/api/cms/faqs)",
    summary: "Giải đáp thắc mắc theo từng chủ đề về may đo, giao hàng, bảo quản vải và đổi trả.",
    features: [
      "Gom nhóm câu hỏi theo chủ đề đồng bộ trực tiếp từ Admin CMS",
      "Tìm kiếm nhanh câu hỏi và hiển thị dạng accordion song ngữ VI/EN",
    ],
    work: {
      fe: [ok("sf-faq-fe-ok1", "Giao diện FAQs gom theo chủ đề, tìm kiếm nhanh và accordion song ngữ VI/EN")],
      be: [ok("sf-faq-be-ok1", "Endpoint GET /api/cms/faqs chỉ trả chủ đề và câu hỏi đang hoạt động")],
      cms: [ok("sf-faq-cms-ok1", "Quản trị chủ đề, câu hỏi VI/EN và thứ tự hiển thị tại Admin CMS")],
    },
  },
  {
    id: "sf-contact",
    area: "storefront",
    group: "Nội dung & Hỗ trợ",
    name: "Liên hệ, Đặt lịch & Bản tin",
    route: "/[locale]/contact (+ Footer Newsletter)",
    href: "/contact",
    status: "partial",
    dataSource: "Chat thật (/api/chat/messages) · Newsletter chưa có BE · Lịch hẹn chưa có",
    summary: "Gửi tin nhắn tư vấn về Hộp thư cửa hàng, xem địa chỉ chi nhánh, đặt lịch thử áo và đăng ký nhận bản tin.",
    features: [
      "Form liên hệ gửi thẳng vào SupportConversation ở Admin",
      "Hiển thị chi nhánh, hotline, giờ mở cửa từ StorefrontSettings",
      "Form đăng ký bản tin ở footer (đang gọi /api/newsletter/subscribe chưa có BE)",
    ],
    work: {
      fe: [
        ok("sf-cnt-fe-ok1", "Trang Liên hệ hiển thị chi nhánh từ StorefrontSettings và gửi tin trực tiếp vào Hộp thư Admin"),
        todo("sf-cnt-fe-1", "medium", "Thêm form đặt lịch hẹn lấy số đo / thử áo tại tiệm trên trang Liên hệ"),
      ],
      be: [
        ok("sf-cnt-be-ok1", "POST /api/chat/messages tiếp nhận tin nhắn tư vấn cho cả khách vãng lai & khách đăng nhập"),
        todo("sf-cnt-be-1", "high", "Tạo endpoint POST /api/newsletter/subscribe (hiện FE đang gọi sẽ bị 404)"),
        todo("sf-cnt-be-2", "medium", "Tạo endpoint POST /api/appointments cho khách đặt lịch hẹn lưu vào bảng Appointment"),
      ],
      cms: [
        ok("sf-cnt-cms-ok1", "Đồng bộ địa chỉ chi nhánh, hotline, email và mạng xã hội từ Thiết lập chung"),
        todo("sf-cnt-cms-1", "low", "Bổ sung cấu hình khung giờ nhận lịch hẹn và danh sách người đăng ký bản tin ở Admin"),
      ],
    },
  },
  {
    id: "sf-about-terms",
    area: "storefront",
    group: "Nội dung & Hỗ trợ",
    name: "Giới thiệu, Điều khoản & Bảo mật",
    route: "/[locale]/about, /terms, /privacy",
    href: "/about",
    status: "done",
    dataSource: "StorefrontSettings + Express API /api/cms/legal (fallback JSON)",
    summary: "Kể câu chuyện thương hiệu Thiên Canh, quy trình thủ công và 2 trang pháp lý tách biệt quản lý động từ Admin CMS.",
    features: [
      "Trang Giới thiệu kết hợp dữ liệu chi nhánh/ảnh từ StorefrontSettings và nội dung song ngữ",
      "Hai trang tách biệt /terms và /privacy đọc từ API /api/cms/legal/:slug kèm fallback song ngữ VI/EN",
      "Biên tập, đánh số phiên bản, ngày hiệu lực và ghi AuditLog ngay trong Admin CMS (?tab=legal)",
    ],
    work: {
      fe: [ok("sf-ab-fe-ok1", "Hoàn thiện trang Giới thiệu và tách riêng 2 màn /terms & /privacy song ngữ VI/EN nối API động")],
      be: [ok("sf-ab-be-ok1", "Endpoint công khai GET /api/cms/legal/:slug (terms | privacy) + bảng LegalDocument")],
      cms: [
        ok("sf-ab-cms-ok1", "Cấu hình ảnh & thông tin trang Giới thiệu trong Thiết lập chung"),
        ok("sf-ab-cms-1", "Tab Trang pháp lý trong Admin CMS cho phép soạn Điều khoản & Chính sách bảo mật kèm xem trước"),
      ],
    },
  },
  {
    id: "sf-chat",
    area: "storefront",
    group: "Nội dung & Hỗ trợ",
    name: "Trợ lý AI & Chat với tiệm (Widget)",
    route: "Nổi trên toàn bộ Storefront",
    status: "done",
    dataSource: "API thật (/api/assistant/chat & /api/chat/*)",
    summary: "Cửa sổ chat kép: hỏi Trợ lý AI tư vấn áo dài/size tức thì hoặc chuyển sang nhắn tin trực tiếp với nhân viên tiệm.",
    features: [
      "Trợ lý AI dùng Gemini hỗ trợ tư vấn sản phẩm, chất liệu và chọn size",
      "Nhắn tin trực tiếp với tiệm (hỗ trợ cả khách vãng lai & khách đăng nhập), đồng bộ 2 chiều với Admin",
    ],
    work: {
      fe: [
        ok("sf-chat-fe-ok1", "Widget chat 2 chế độ (Trợ lý AI & Nhắn tin trực tiếp), tải động tối ưu bundle"),
        todo("sf-chat-fe-1", "low", "Nâng cấp nhận tin nhắn mới theo WebSocket/SSE thay polling định kỳ"),
        todo("sf-chat-fe-2", "low", "Dọn file features/chat/data/chatMock.ts không còn cần thiết"),
      ],
      be: [
        ok("sf-chat-be-ok1", "API /api/assistant/chat (Gemini) và /api/chat/conversation + /messages có rate-limit"),
        todo("sf-chat-be-1", "low", "Bổ sung kênh SSE/WebSocket đẩy tin nhắn realtime cho cả khách và Admin"),
      ],
      cms: [],
    },
  },

  // ─── AUTH ────────────────────────────────────────────────────────────────────
  {
    id: "auth-store",
    area: "auth",
    group: "Xác thực",
    name: "Đăng nhập, Đăng ký, Quên & Đổi mật khẩu",
    route: "/[locale]/login, /signin, /forgot, /changePassword",
    href: "/login",
    status: "done",
    dataSource: "API thật (/api/auth/*, /api/otp/*)",
    summary: "Luồng xác thực khách hàng đầy đủ bằng Email/SĐT + mật khẩu, OTP SĐT, Google OAuth và khôi phục mật khẩu.",
    features: [
      "Đăng ký bắt buộc xác minh mã 6 số (email/SĐT); đăng nhập mật khẩu, OTP hoặc Google",
      "Access token RS256 15p trong bộ nhớ + Refresh token httpOnly xoay vòng có ân hạn 30s",
      "Quên mật khẩu thu hồi toàn bộ phiên ở cả Storefront lẫn Admin",
    ],
    work: {
      fe: [
        ok("auth-fe-ok1", "4 màn auth đầy đủ, giữ access token chỉ trong bộ nhớ (authStore), tự refresh cùng origin"),
        ok("auth-fe-ok2", "Validate Zod dùng chung từ @repo/shared/validation, hiển thị lỗi qua mã KEY i18n"),
      ],
      be: [
        ok("auth-be-ok1", "Hệ thống JWT RS256 aud=store, xoay vòng refresh token + phát hiện tái sử dụng thu hồi cả họ phiên"),
        ok("auth-be-ok2", "Mã xác minh 6 số constant-time tối đa 5 lần sai, rate-limit Redis và chống dò tài khoản"),
        todo("auth-be-1", "high", "Cấu hình nhà cung cấp SMS & SMTP thật cho môi trường production (hiện dev dùng mock)"),
      ],
      cms: [],
    },
  },
  {
    id: "auth-admin",
    area: "auth",
    group: "Xác thực",
    name: "Đăng nhập Khu Quản trị",
    route: "/[locale]/admin/login",
    href: "/admin/login",
    status: "done",
    dataSource: "API thật (/api/auth/admin/login, /logout)",
    summary: "Cổng đăng nhập riêng cho ADMIN/STAFF chỉ dùng email + mật khẩu, tách biệt hoàn toàn phiên với storefront.",
    features: [
      "Cookie httpOnly admin_token (SameSite=Strict, aud=admin) kiểm tra DB tức thì mỗi request",
      "Tự hết hạn sau 8 giờ nhàn rỗi, rate-limit theo IP & tài khoản, chống dò email (timing safe)",
    ],
    work: {
      fe: [
        ok("auth-adm-fe-ok1", "Form đăng nhập quản trị riêng, tích hợp proxy.ts chặn sớm RS256 và chuyển 403 với CUSTOMER"),
        ok("auth-adm-fe-ok2", "useAdminSession đọc phiên thật từ server, không lưu localStorage hay tự ghi cookie"),
      ],
      be: [
        ok("auth-adm-be-ok1", "POST /api/auth/admin/login & /logout cấp cookie httpOnly SameSite=Strict, tạo UserSession ADMIN"),
        ok("auth-adm-be-ok2", "Chống timing side-channel bằng dummy bcrypt hash, idle timeout 8h và thu hồi tức thì khi khóa/đổi MK"),
      ],
      cms: [],
    },
  },

  // ─── ADMIN ───────────────────────────────────────────────────────────────────
  {
    id: "adm-dashboard",
    area: "admin",
    group: "Tổng quan",
    name: "Tổng quan vận hành",
    route: "/[locale]/admin/dashboard",
    href: "/admin/dashboard",
    status: "done",
    dataSource: "Prisma trực tiếp (Server Actions)",
    summary: "Màn hình điều hành trong ngày hiển thị đúng các khối dữ liệu theo quyền từng nhân viên.",
    features: [
      "4 nhóm KPI tách quyền (Thực thu/Công nợ · Bàn may · Đơn gấp · Lịch hẹn hôm nay)",
      "Bảng Kanban điều phối đơn may đo, lịch hẹn hôm nay kèm xem nhanh số đo",
      "Hàng đợi việc cần xử lý ngay và cảnh báo cây vải sắp hết kèm nút ẩn nhanh sản phẩm",
    ],
    work: {
      fe: [
        ok("adm-dash-fe-ok1", "4 thẻ KPI, bảng Kanban kéo/chuyển công đoạn, lịch hẹn hôm nay, hàng đợi & cảnh báo vải"),
        ok("adm-dash-fe-ok2", "Tách rạch ròi quyền VIEW_REPORTS, MANAGE_ORDERS, UPDATE_TAILORING, MANAGE_INVENTORY"),
        todo("adm-dash-fe-1", "low", "Bổ sung biểu đồ xu hướng doanh thu / số đơn 7–30 ngày cho quyền VIEW_REPORTS"),
      ],
      be: [
        ok("adm-dash-be-ok1", "Server Actions xác thực phiên + quyền từng khối; chuyển bước Kanban khóa dòng Order + ghi AuditLog/TailoringLog"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-collections",
    area: "admin",
    group: "Danh mục",
    name: "Bộ sưu tập",
    route: "/[locale]/admin/catalog/collections, /[id]",
    href: "/admin/catalog/collections",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Quản lý bộ sưu tập theo mùa, vòng đời mở bán, gắn sản phẩm nổi bật, lookbook và ghim trang chủ.",
    features: [
      "Vòng đời 4 bước (Nháp → Sắp ra mắt → Đang bán → Lưu trữ) kèm kiểm tra điều kiện công bố",
      "Giới hạn tối đa 4 bộ sưu tập ghim trang chủ, xem trước giao diện storefront",
      "Gắn nhiều sản phẩm, sắp thứ tự, bật/tắt bán hàng loạt theo bộ sưu tập",
    ],
    work: {
      fe: [
        ok("adm-col-fe-ok1", "Danh sách & màn chi tiết soạn BST song ngữ, ảnh desktop/mobile, lookbook, chọn SP và xem trước"),
      ],
      be: [
        ok("adm-col-be-ok1", "Transaction khóa dòng chống TOCTOU, advisory lock giới hạn 4 BST trang chủ và sinh mã BST-XXXX"),
        ok("adm-col-be-ok2", "Xóa mềm giữ lịch sử SEO, ghi AuditLog và xóa cache catalog storefront"),
      ],
      cms: [
        ok("adm-col-cms-ok1", "Quản trị đầy đủ nội dung câu chuyện BST, SEO title/description song ngữ VI/EN"),
      ],
    },
  },
  {
    id: "adm-categories",
    area: "admin",
    group: "Danh mục",
    name: "Loại sản phẩm",
    route: "/[locale]/admin/catalog/categories, /[id]",
    href: "/admin/catalog/categories",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Quản lý cây danh mục 2 cấp gắn quy chuẩn 5 nhóm hàng (ProductGroup) và bảng size mặc định.",
    features: [
      "Bảng danh sách song hành sơ đồ cây kéo-thả đổi thứ tự và thanh tỷ trọng sản phẩm",
      "Nhóm gốc chọn ProductGroup (khóa khi đã dùng); loại con thừa hưởng nhóm và gắn bảng size mẫu hoặc bảng riêng",
      "Chỉ cho phép xóa danh mục trống (0 con, 0 sản phẩm)",
    ],
    work: {
      fe: [
        ok("adm-cat-fe-ok1", "Bảng danh sách + sơ đồ cây kéo-thả Reorder đồng bộ sáng 2 chiều, dialog sửa nhanh & nhập bảng size riêng"),
      ],
      be: [
        ok("adm-cat-be-ok1", "Server ép nhóm gốc không có bảng size, con thừa hưởng ProductGroup; khóa không ghi đè bảng mẫu (isCustom)"),
        ok("adm-cat-be-ok2", "Chặn xóa khi còn con/sản phẩm, chống trùng ID khi reorder và tự dọn bảng size riêng mồ côi"),
      ],
      cms: [
        ok("adm-cat-cms-ok1", "Hỗ trợ tên/mô tả song ngữ VI/EN và cấp đường dẫn slug trung lập cat-XXXX"),
      ],
    },
  },
  {
    id: "adm-size-charts",
    area: "admin",
    group: "Danh mục",
    name: "Bảng size mẫu",
    route: "/[locale]/admin/catalog/size-charts, /[id]",
    href: "/admin/catalog/size-charts",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Xây dựng các bảng quy đổi kích cỡ chuẩn, ngưỡng bigsize, phụ phí và hướng dẫn đo cho từng nhóm hàng.",
    features: [
      "Lưới số đo min–max (hỗ trợ dán từ Excel), thêm nhanh ký hiệu size và cài ngưỡng bigsize theo cột",
      "Cài phụ phí bigsize, lượng vải cộng thêm và ảnh hướng dẫn đo",
      "Nhân bản bảng size, chặn xóa khi đang gắn cho loại/sản phẩm",
    ],
    work: {
      fe: [
        ok("adm-sc-fe-ok1", "Danh sách lọc đa chiều, màn chi tiết chỉ xem và lưới SizeChartGrid hỗ trợ dán từ Excel"),
      ],
      be: [
        ok("adm-sc-be-ok1", "Lưu lưới trong transaction, tự reset cột khi đổi group (chưa dùng), khóa xóa khi đang gắn loại/SP"),
        ok("adm-sc-be-ok2", "Lọc bỏ bảng riêng isCustom khỏi danh sách mẫu và tối ưu query đếm SP không N+1"),
      ],
      cms: [
        ok("adm-sc-cms-ok1", "Hướng dẫn đo song ngữ VI/EN + upload ảnh minh họa đo lên Cloudinary"),
      ],
    },
  },
  {
    id: "adm-materials",
    area: "admin",
    group: "Danh mục",
    name: "Chất liệu vải (Master Data)",
    route: "/[locale]/admin/catalog/materials, /[id]",
    href: "/admin/catalog/materials",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Quản lý hồ sơ chuẩn của từng dòng vải: xuất xứ, bảng màu kèm ảnh mẫu, thành phần sợi, định mức và bảo quản.",
    features: [
      "Quản lý bảng màu & ảnh cận cảnh từng màu, quy trình dệt và video",
      "Thành phần sợi bắt buộc đủ 100%, định mức mét vải may áo/quần, 5 thanh cảm quan và nhãn bảo quản",
      "Cảnh báo thiếu dữ liệu công khai và chặn xóa khi đã có cây vải hoặc sản phẩm dùng",
    ],
    work: {
      fe: [
        ok("adm-mat-fe-ok1", "Màn danh sách + chi tiết có slide ảnh từng màu, dialog thành phần sợi, định mức, 5 thanh đo & nhãn giặt"),
      ],
      be: [
        ok("adm-mat-be-ok1", "Khóa tuần tự cấp mã VL-XXXXXX & thêm màu CL-XXXX, khóa dòng khi cập nhật/xóa và kiểm tra colorIds"),
        ok("adm-mat-be-ok2", "Chặn công khai khi thiếu dữ liệu bắt buộc và xóa cache tag fabrics ngay khi lưu"),
      ],
      cms: [
        ok("adm-mat-cms-ok1", "Biên tập xuất xứ, quy trình dệt, mô tả & lưu ý bảo quản song ngữ VI/EN"),
      ],
    },
  },
  {
    id: "adm-attributes",
    area: "admin",
    group: "Danh mục",
    name: "Thuộc tính sản phẩm",
    route: "/[locale]/admin/catalog/attributes",
    href: "/admin/catalog/attributes",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Quản lý màu sắc, kích cỡ (biến thể SKU) và các nhóm đặc tính thiết kế (cổ áo, tay áo, kỹ thuật họa tiết...).",
    features: [
      "Khóa hệ thống 2 nhóm COLOR/SIZE; tự do thêm/sửa/sắp thứ tự/xóa các nhóm đặc tính thiết kế",
      "Cấu hình phạm vi nhóm hàng áp dụng (applicableGroups), hiển thị bộ lọc và chọn đơn/nhiều",
      "Chặn xóa giá trị đang dùng ở SKU, cây vải, chất liệu hoặc sản phẩm",
    ],
    work: {
      fe: [
        ok("adm-attr-fe-ok1", "Giao diện 2 cột chọn nhóm & quản trị giá trị, bảng chọn mã màu hex/họ màu và ảnh đặc tính"),
      ],
      be: [
        ok("adm-attr-be-ok1", "Khóa hệ thống COLOR/SIZE, đồng bộ ProductVariant khi đổi SIZE.code/COLOR.name, chặn subset khi reorder"),
        ok("adm-attr-be-ok2", "Chặn xóa màu khi còn tham chiếu ở ProductVariant, Fabric, Material.colorIds hoặc Product.primaryColorId"),
      ],
      cms: [
        ok("adm-attr-cms-ok1", "Quản lý tên/mô tả song ngữ VI/EN cho từng nhóm và giá trị thuộc tính"),
      ],
    },
  },
  {
    id: "adm-products",
    area: "admin",
    group: "Sản phẩm",
    name: "Quản lý sản phẩm",
    route: "/[locale]/admin/products, /[id]",
    href: "/admin/products",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Tạo và biên tập toàn bộ sản phẩm áo dài (một món / theo bộ / may đo), quản lý ảnh theo màu và ma trận SKU.",
    features: [
      "Kế thừa tự động quy tắc hình thức bán, size, bảng size và chất liệu từ danh mục",
      "Tự sinh mã sản phẩm theo nhóm và mã SKU (SKU đã lưu được khóa cố định không đổi mã)",
      "Xem trước giao diện khách hàng trực tiếp từ dữ liệu DB thật, bật/tắt bán lẻ hoặc hàng loạt",
    ],
    work: {
      fe: [
        ok("adm-prd-fe-ok1", "Dialog tạo nhanh → màn chi tiết đầy đủ, ma trận biến thể màu×size, ảnh theo màu và xem trước qua React Query"),
      ],
      be: [
        ok("adm-prd-be-ok1", "Khóa giữ nguyên SKU đã lưu, kiểm tra applicableGroups/allowMultiple, khóa dòng biến thể & ghi INVENTORY_ADJUSTED"),
        ok("adm-prd-be-ok2", "Chặn mở bán sản phẩm chưa đủ ảnh/giá/biến thể, chặn xóa SKU đã có đơn/giỏ, xóa cache catalog"),
      ],
      cms: [
        ok("adm-prd-cms-ok1", "Soạn tên & mô tả sản phẩm song ngữ VI/EN, gắn bảng size riêng nếu cần"),
      ],
    },
  },
  {
    id: "adm-fabrics",
    area: "admin",
    group: "Kho",
    name: "Kho cây vải",
    route: "/[locale]/admin/inventory/fabrics, /[id]",
    href: "/admin/inventory/fabrics",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Theo dõi tồn mét thực tế của từng cây vải theo khổ vải, ghi nhận cắt/nhập/hao hụt và ước tính số áo còn cắt.",
    features: [
      "Nhập cây vải tự sinh mã CV-XXXXXX, gắn chất liệu/màu/khổ vải và ngưỡng cảnh báo",
      "Ghi biến động Cắt may / Nhập thêm / Hao hụt / Kiểm kê trong transaction khóa dòng",
      "Bật/tắt nhanh sản phẩm liên kết khi cây vải hết hàng",
    ],
    work: {
      fe: [
        ok("adm-fab-fe-ok1", "Bảng thước vải + vạch ngưỡng + số áo ước tính, màn chi tiết [id], dialog biến động & nhập cây chống double-submit"),
      ],
      be: [
        ok("adm-fab-be-ok1", "Khóa dòng Fabric FOR UPDATE khi ghi biến động, kiểm tra colorId thuộc COLOR, cấp mã CV-XXXXXX tuần tự"),
        ok("adm-fab-be-ok2", "Ghi AuditLog + FabricMovement và đồng bộ cache thư mục vải storefront"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-inventory",
    area: "admin",
    group: "Kho",
    name: "Kho SKU may sẵn",
    route: "/[locale]/admin/inventory/skus",
    href: "/admin/inventory/skus",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Kiểm soát tồn kho thực tế và tồn giữ chỗ của hàng may sẵn theo sản phẩm hoặc từng mã SKU.",
    features: [
      "Xem gom theo dải size từng sản phẩm (đánh dấu màu hết hàng) hoặc tách từng mã SKU sắp hết",
      "Điều chỉnh tồn bằng ma trận màu × size (nhập/bán tại tiệm/hỏng/kiểm kê lạc quan)",
      "Ghi AuditLog chi tiết từng mã trước → sau và xóa cache storefront ngay lập tức",
    ],
    work: {
      fe: [
        ok("adm-inv-fe-ok1", "Chế độ gom theo sản phẩm & theo từng SKU, dialog điều chỉnh ma trận màu×size theo lý do"),
      ],
      be: [
        ok("adm-inv-be-ok1", "Khóa dòng ProductVariant FOR UPDATE, tính tồn giữ chỗ từ đơn đang mở, kiểm kê lạc quan chống ghi đè"),
        ok("adm-inv-be-ok2", "Ghi AuditLog INVENTORY_ADJUSTED từng SKU trước→sau và xóa cache catalog storefront"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-inv-history",
    area: "admin",
    group: "Kho",
    name: "Lịch sử biến động kho",
    route: "/[locale]/admin/inventory/history",
    href: "/admin/inventory/history",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Nhật ký tập trung theo ngày tổng hợp mọi biến động nhập/xuất/hao hụt/hoàn tồn của cả SKU lẫn cây vải.",
    features: [
      "Gộp 3 nguồn dữ liệu thật: kiểm kê SKU + đơn online (kể cả hoàn tồn hủy đơn) + biến động cây vải",
      "Lọc theo loại hàng, chiều biến động và khoảng thời gian 7–180 ngày",
    ],
    work: {
      fe: [ok("adm-invh-fe-ok1", "Dòng nhật ký gom theo ngày, lọc loại hàng/chiều biến động/kỳ và thanh tóm tắt kỳ")],
      be: [ok("adm-invh-be-ok1", "Query tổng hợp 3 nguồn DB thật theo múi giờ tiệm SHOP_TIME_ZONE, tách rõ xuất đơn & hoàn tồn")],
      cms: [],
    },
  },
  {
    id: "adm-tailoring",
    area: "admin",
    group: "Đơn hàng & Xưởng",
    name: "Xưởng đang may (May đo)",
    route: "/[locale]/admin/tailoring, /[orderId]",
    href: "/admin/tailoring",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Theo dõi tiến độ 6 công đoạn cho từng chiếc áo may đo, cảnh báo trễ hạn và in phiếu cắt may cho thợ.",
    features: [
      "Bảng tiến độ 6 công đoạn, tự xếp ưu tiên đơn trễ hạn / thiếu cọc / đơn hủy còn may",
      "Phiếu may chi tiết: số đo, chất liệu, tải ảnh tiến độ xưởng, in phiếu và ghi TailoringLog",
      "Chặn chuyển bước khi đơn hủy/thiếu cọc; món đầu rời chờ vải tự chuyển đơn sang Đang may",
    ],
    work: {
      fe: [
        ok("adm-tlr-fe-ok1", "Bảng 6 công đoạn responsive (container query), phiếu may in được và tải ảnh tiến độ xưởng"),
      ],
      be: [
        ok("adm-tlr-be-ok1", "Transaction khóa dòng + tailoringTransitionError dùng chung; tự chuyển đơn CONFIRMED→IN_PRODUCTION"),
        ok("adm-tlr-be-ok2", "Hỗ trợ upload ảnh vào thư mục tailoring (bắt buộc phiên admin_token) và ghi TailoringLog"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-orders",
    area: "admin",
    group: "Đơn hàng & Xưởng",
    name: "Quản lý đơn hàng",
    route: "/[locale]/admin/orders, /[id]",
    href: "/admin/orders",
    status: "partial",
    dataSource: "Prisma trực tiếp",
    summary: "Xử lý vòng đời đơn hàng, đối soát thu tiền/cọc và gửi yêu cầu phê duyệt khi cần hủy, hoàn tiền hoặc giảm giá tay.",
    features: [
      "Lọc đơn theo 6 tab vòng đời kèm gợi ý việc kế tiếp cần làm trên từng dòng",
      "Chuyển bước đơn chặt chẽ (đơn may đo chỉ đóng gói khi xưởng hoàn tất)",
      "Ghi nhận tiền thu idempotent và bắt buộc qua luồng Phê duyệt cho hủy/hoàn/giảm giá tay",
    ],
    work: {
      fe: [
        ok("adm-ord-fe-ok1", "Bảng đơn 6 tab vòng đời + việc kế tiếp, màn chi tiết đơn, ghi nhận tiền & gửi đề xuất phê duyệt"),
        todo("adm-ord-fe-1", "medium", "Thêm nút đẩy đơn & in nhãn vận đơn từ đối tác giao hàng trên màn chi tiết đơn"),
      ],
      be: [
        ok("adm-ord-be-ok1", "Chuyển bước có khóa dòng Order FOR UPDATE, ghi nhận tiền idempotent theo requestId và tạo ApprovalRequest"),
        todo("adm-ord-be-1", "high", "Tích hợp webhook đối soát chuyển khoản tự động cập nhật paidAmount + OrderPaymentEntry"),
        todo("adm-ord-be-2", "medium", "Tích hợp API tạo vận đơn & nhận webhook cập nhật trạng thái giao hàng (GHN/GHTK)"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-returns",
    area: "admin",
    group: "Đơn hàng & Xưởng",
    name: "Bảo hành & Hoàn trả",
    route: "/[locale]/admin/returns",
    href: "/admin/returns",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Bàn tiếp nhận hai khung xử lý phiếu sửa chữa, bảo hành, đổi size và trả hàng hoàn tiền.",
    features: [
      "Đối chiếu chính sách tự động (hạn ngày theo loại, chặn đổi/trả hàng may đo)",
      "Ghi nhật ký xử lý, ghi chú nội bộ và tự tạo yêu cầu Phê duyệt hoàn tiền (REFUND)",
    ],
    work: {
      fe: [ok("adm-ret-fe-ok1", "Bàn tiếp nhận 2 khung (hàng đợi theo tab + chi tiết phiếu, 1 nút việc kế tiếp, nhật ký)")],
      be: [
        ok("adm-ret-be-ok1", "Khóa dòng Order + ReturnTicket, chặn đổi/trả áo may đo, tự sinh ApprovalRequest(REFUND) & ghi AuditLog"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-support-chat",
    area: "admin",
    group: "Đơn hàng & Xưởng",
    name: "Hộp thư hỗ trợ khách hàng",
    route: "/[locale]/admin/support-chat",
    href: "/admin/support-chat",
    status: "partial",
    dataSource: "Prisma trực tiếp (polling)",
    summary: "Nhắn tin trực tiếp với khách hàng kèm ngữ cảnh số đo và 3 đơn gần nhất ngay cạnh khung chat.",
    features: [
      "Nhận/gỡ phụ trách hội thoại, gửi văn bản + ảnh, đánh dấu đã giải quyết",
      "Tự hiển thị thông tin khách, hồ sơ số đo và đơn gần nhất ngay trên màn tiếp nhận",
    ],
    work: {
      fe: [
        ok("adm-chat-fe-ok1", "Bàn chat 3 cột (danh sách hội thoại, khung chat kèm ảnh, ngữ cảnh khách/số đo/đơn) & badge chưa đọc"),
        todo("adm-chat-fe-1", "low", "Chuyển từ polling sang nhận tin realtime qua SSE/WebSocket kèm thông báo âm thanh"),
      ],
      be: [
        ok("adm-chat-be-ok1", "Server Actions gửi/gán/đóng hội thoại, tải 80 tin nhắn mới nhất đảo tăng dần & hỗ trợ upload folder support"),
        todo("adm-chat-be-1", "low", "Cung cấp luồng sự kiện realtime khi khách gửi tin nhắn mới"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-prod-reviews",
    area: "admin",
    group: "Bình luận & Đánh giá",
    name: "Đánh giá sản phẩm",
    route: "/[locale]/admin/reviews/products",
    href: "/admin/reviews/products",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Kiểm duyệt đánh giá sao và phản hồi của khách trên sản phẩm, tự đồng bộ lại điểm trung bình.",
    features: [
      "Gom nhóm theo sản phẩm + dòng thời gian cột phải, lọc theo trạng thái duyệt",
      "Duyệt / Ẩn / Từ chối / Xóa mềm và phản hồi 1 cấp dưới tên tiệm Thiên Canh",
    ],
    work: {
      fe: [ok("adm-pr-fe-ok1", "Giao diện gom theo SP + timeline cột phải, lọc trạng thái, xem ảnh & trả lời 1 cấp")],
      be: [
        ok("adm-pr-be-ok1", "Khóa dòng Product/Review tính lại ratingSum/ratingCount, chặn reply review ẩn/từ chối & xóa cache catalog"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-store-reviews",
    area: "admin",
    group: "Bình luận & Đánh giá",
    name: "Đánh giá cửa hàng",
    route: "/[locale]/admin/reviews/store",
    href: "/admin/reviews/store",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Duyệt cảm nhận khách hàng, nhập đánh giá sưu tầm từ Zalo/tại tiệm và chọn tối đa 6 mục ghim trang chủ.",
    features: [
      "Tạo đánh giá sưu tầm song ngữ VI/EN; bảo vệ nội dung/sao gốc của đánh giá khách thật",
      "Ghim / bỏ ghim lên khối Khoảnh khắc ý nghĩa ở trang chủ (khóa giới hạn tối đa 6 mục)",
    ],
    work: {
      fe: [ok("adm-sr-fe-ok1", "Quản lý đánh giá cửa hàng, dialog tạo/sửa sưu tầm VI/EN, phản hồi và công tắc ghim trang chủ")],
      be: [
        ok("adm-sr-be-ok1", "Khóa bảng đảm bảo tối đa 6 mục ghim, bảo vệ nội dung/sao gốc đánh giá CUSTOMER, kiểm tra deletedAt"),
      ],
      cms: [ok("adm-sr-cms-ok1", "Đánh giá ghim đồng bộ trực tiếp ra khối Khoảnh khắc ý nghĩa trên Trang chủ")],
    },
  },
  {
    id: "adm-art-comments",
    area: "admin",
    group: "Bình luận & Đánh giá",
    name: "Bình luận bài viết",
    route: "/[locale]/admin/reviews/articles",
    href: "/admin/reviews/articles",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Kiểm duyệt bình luận độc giả dưới các bài viết tạp chí và trả lời với tư cách tác giả.",
    features: [
      "Duyệt / Ẩn / Từ chối / Xóa mềm bình luận và phản hồi 1 cấp",
      "Tự khóa dòng bài viết để đồng bộ chính xác bộ đếm commentCount",
    ],
    work: {
      fe: [ok("adm-ac-fe-ok1", "Màn duyệt bình luận bài viết, trả lời tác giả 1 cấp và gắn tag người nhận")],
      be: [ok("adm-ac-be-ok1", "Phân quyền riêng articleComments, khóa dòng Article đồng bộ commentCount và xóa mềm giữ audit")],
      cms: [],
    },
  },
  {
    id: "adm-customers",
    area: "admin",
    group: "Người dùng",
    name: "Quản lý khách hàng",
    route: "/[locale]/admin/customers, /[id]",
    href: "/admin/customers",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Tra cứu hồ sơ khách đăng ký và khách vãng lai (gom theo SĐT), lịch sử đơn, công nợ và số đo.",
    features: [
      "Tự phân nhóm khách (khách quen, mới, có số đo, còn phải thu, lâu chưa quay lại, đã khóa)",
      "Hồ sơ chi tiết gồm đơn hàng, số đo, địa chỉ, sinh nhật sắp tới",
      "Khóa/mở tài khoản khách hàng (chỉ ADMIN, bắt buộc lý do và thu hồi phiên ngay)",
    ],
    work: {
      fe: [ok("adm-cus-fe-ok1", "2 tab khách có tài khoản/vãng lai, bộ lọc phân khúc tự suy và hồ sơ chi tiết 2 cột")],
      be: [
        ok("adm-cus-be-ok1", "Gom khách vãng lai theo SĐT chuẩn hóa; khóa/mở chỉ ADMIN (bắt buộc lý do + xóa mọi UserSession)"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-staff",
    area: "admin",
    group: "Người dùng & Cấu hình",
    name: "Nhân sự & Phân quyền",
    route: "/[locale]/admin/staff, /[id], /settings/permissions",
    href: "/admin/staff",
    status: "done",
    dataSource: "Prisma trực tiếp (Chỉ ADMIN)",
    summary: "Quản lý tài khoản nhân viên, đặt lại mật khẩu, ma trận tick quyền hàng loạt và bộ quyền mẫu.",
    features: [
      "Tạo nhân viên, khóa/mở (chặn tự khóa mình), đặt lại MK thu hồi phiên ở cả 2 khu",
      "Ma trận phân quyền nhân viên × 5 quyền lưu 1 transaction có khóa lạc quan",
      "Quản lý bộ quyền mẫu (RoleTemplate) và xem lịch sử 20 lần thay đổi quyền gần nhất",
    ],
    work: {
      fe: [
        ok("adm-stf-fe-ok1", "Danh sách nhân sự, hồ sơ bật/tắt quyền, ma trận phân quyền 3 tab (Ma trận / Lịch sử / Bộ quyền mẫu)"),
      ],
      be: [
        ok("adm-stf-be-ok1", "Chỉ ADMIN, khóa where role=STAFF trong transaction, thu hồi cả phiên STORE+ADMIN khi khóa/reset MK"),
        ok("adm-stf-be-ok2", "Khóa lạc quan ma trận phân quyền, cấm xóa RoleTemplate hệ thống và ghi AuditLog kèm IP"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-vouchers",
    area: "admin",
    group: "Khuyến mãi",
    name: "Mã giảm giá (Coupon)",
    route: "/[locale]/admin/vouchers, /new, /[id]",
    href: "/admin/vouchers",
    status: "done",
    dataSource: "Prisma trực tiếp (Chỉ ADMIN)",
    summary: "Tạo và theo dõi mã giảm giá theo phần trăm/tiền cố định, giới hạn lượt dùng và xem trước vé coupon.",
    features: [
      "Cài điều kiện đơn tối thiểu, giảm tối đa, giới hạn tổng & mỗi khách, loại trừ hàng may đo",
      "Nhân bản mã, xem danh sách đơn đã áp mã; chặn đổi mã/xóa khi đã phát sinh đơn",
    ],
    work: {
      fe: [ok("adm-vou-fe-ok1", "Danh sách lọc đa chiều, trình soạn có xem trước vé coupon, hoàn tác & xem đơn đã áp mã")],
      be: [
        ok("adm-vou-be-ok1", "Validate ngày lịch thật & luật chéo trường, khóa dòng kiểm tra _count.orders trong transaction"),
      ],
      cms: [ok("adm-vou-cms-ok1", "Hỗ trợ mô tả khuyến mãi song ngữ VI/EN")],
    },
  },
  {
    id: "adm-sale-events",
    area: "admin",
    group: "Khuyến mãi",
    name: "Chương trình Sale",
    route: "/[locale]/admin/sale-events, /new, /[id]",
    href: "/admin/sale-events",
    status: "done",
    dataSource: "Prisma trực tiếp (Chỉ ADMIN)",
    summary: "Lên lịch các đợt giảm giá theo thời gian, cài giá riêng/suất giới hạn từng sản phẩm và đo kết quả bán thật.",
    features: [
      "Lịch sale trực quan, cột cần để ý, khóa giờ bắt đầu khi đang chạy, tự gỡ trùng ghim trang chủ",
      "Chọn phạm vi toàn shop/danh mục/BST/sản phẩm, cài giá ghi đè & suất sale từng SP",
      "Thống kê kết quả bán thực tế và nhật ký AuditLog của đợt sale",
    ],
    work: {
      fe: [
        ok("adm-se-fe-ok1", "Lịch sale + cột cần để ý, màn soạn chi tiết kèm bảng SP ảnh thật, xem trước thẻ & thống kê bán thật"),
      ],
      be: [
        ok("adm-se-be-ok1", "Khóa startAt khi đang chạy, chặn bypass validate khi sửa đợt đã công bố, advisory lock chống trùng ghim trang chủ"),
        ok("adm-se-be-ok2", "Khóa dòng khi xóa đợt sale và xóa cache catalog storefront"),
      ],
      cms: [ok("adm-se-cms-ok1", "Tên, nhãn badge và mô tả đợt sale song ngữ VI/EN")],
    },
  },
  {
    id: "adm-approvals",
    area: "admin",
    group: "Phê duyệt",
    name: "Phê duyệt (Hàng đợi, Lịch sử, Của tôi)",
    route: "/[locale]/admin/approvals, /history, /mine",
    href: "/admin/approvals",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Kiểm soát hai lớp cho thao tác nhạy cảm (hủy đơn, hoàn tiền, giảm giá tay) giữa STAFF gửi và ADMIN duyệt.",
    features: [
      "Duyệt Hủy đơn tự hoàn tồn kho/voucher/suất sale; duyệt Giảm giá tay tự trừ tổng đơn",
      "Hoàn tiền tách rõ bước duyệt và bước xác nhận thực chi (ghi OrderPaymentEntry & chốt ReturnTicket)",
      "Màn Yêu cầu của tôi riêng cho STAFF theo dõi trạng thái đề xuất",
    ],
    work: {
      fe: [
        ok("adm-apr-fe-ok1", "3 màn tách vai trò (Hàng đợi & Lịch sử chỉ ADMIN · Yêu cầu của tôi chỉ STAFF), lọc tách bạch không trùng mục"),
      ],
      be: [
        ok("adm-apr-be-ok1", "Transaction + khóa dòng Order + khóa lạc quan chống duyệt/thực chi 2 lần; tự hoàn tồn/voucher/sale khi hủy đơn"),
        ok("adm-apr-be-ok2", "Thực chi hoàn tiền ghi OrderPaymentEntry idempotent, đóng ReturnTicket và ghi AuditLog kèm IP"),
      ],
      cms: [],
    },
  },
  {
    id: "adm-site-settings",
    area: "admin",
    group: "Cấu hình",
    name: "Thiết lập chung",
    route: "/[locale]/admin/settings/general",
    href: "/admin/settings/general",
    status: "partial",
    dataSource: "Prisma trực tiếp (StorefrontSettings)",
    summary: "Cấu hình nhận diện thương hiệu, chi nhánh (34 tỉnh), giao diện theo mùa, liên hệ, SEO và chế độ bảo trì.",
    features: [
      "Chỉnh tên/logo, nhiều chi nhánh, thanh thông báo đầu trang, mạng xã hội, SEO mặc định",
      "Khóa lạc quan version chống ghi đè đồng thời, tự xóa cache storefront ngay khi lưu",
    ],
    work: {
      fe: [ok("adm-ss-fe-ok1", "Giao diện cấu hình thương hiệu, chi nhánh 34 tỉnh, giao diện theo mùa, thông báo, SEO & bảo trì")],
      be: [ok("adm-ss-be-ok1", "Khóa lạc quan version trong transaction, chuẩn hóa chi nhánh chính, ghi AuditLog & xóa cache toàn site")],
      cms: [
        ok("adm-ss-cms-ok1", "Quản trị toàn bộ thông tin liên hệ, thanh thông báo, SEO và trang Giới thiệu song ngữ"),
        todo("adm-set-cms-1", "medium", "Mở rộng thêm khối quản trị Hero Trang chủ và trang Điều khoản/Chính sách ngay trong cấu hình"),
      ],
    },
  },
  {
    id: "adm-shipping-payment",
    area: "admin",
    group: "Cấu hình",
    name: "Vận chuyển & Thanh toán",
    route: "/[locale]/admin/settings/shipping-payment",
    href: "/admin/settings/shipping-payment",
    status: "partial",
    dataSource: "Prisma trực tiếp (ShippingPaymentPolicy)",
    summary: "Thiết lập vùng giao hàng nội địa/quốc tế, ngưỡng miễn phí ship, phương thức thanh toán, VietQR và thử tính đơn.",
    features: [
      "Cấu hình vùng giao 34 tỉnh & quốc tế, thời gian chuẩn bị, quy tắc COD/Cọc/Chuyển khoản",
      "Mã hóa token đối tác vận chuyển AES-256-GCM an toàn và công cụ Thử tính đơn ngay cột phải",
    ],
    work: {
      fe: [
        ok("adm-sp-fe-ok1", "Cấu hình vùng giao nội địa 34 tỉnh & quốc tế, VietQR, cảnh báo lỗi chặn lưu và hộp Thử tính đơn"),
      ],
      be: [
        ok("adm-sp-be-ok1", "Mã hóa token đối tác AES-256-GCM (không lộ plaintext về client), khóa lạc quan version & ghi AuditLog kèm IP"),
        todo("adm-ship-be-1", "medium", "Nối token đối tác đã mã hóa để gọi API tính cước & tạo vận đơn thật với GHN/GHTK"),
      ],
      cms: [ok("adm-sp-cms-ok1", "Chính sách vận chuyển & tài khoản ngân hàng tự áp dụng ngay xuống luồng Checkout storefront")],
    },
  },
  {
    id: "adm-cms",
    area: "admin",
    group: "Cấu hình",
    name: "Nội dung & FAQs (CMS)",
    route: "/[locale]/admin/cms, /articles/new, /articles/[id]",
    href: "/admin/cms",
    status: "done",
    dataSource: "Prisma trực tiếp",
    summary: "Soạn thảo bài viết tạp chí song ngữ VI/EN có kiểm tra SEO và quản lý toàn bộ chủ đề/câu hỏi FAQs.",
    features: [
      "Trình soạn bài tối giản có xem trước, thước đo mô tả SEO, xem trước Google và chặn đăng bài thiếu",
      "Quản lý chuyên mục bài viết, chủ đề FAQ và sắp thứ tự câu hỏi trong từng chủ đề",
    ],
    work: {
      fe: [
        ok("adm-cms-fe-ok1", "2 tab Bài viết & FAQs trên URL, trình soạn bài có xem trước Google/mục lục và bàn soạn FAQ 2 khung"),
      ],
      be: [
        ok("adm-cms-be-ok1", "Advisory lock cấp mã art-/ac-/ft-, khóa dòng khi xóa taxonomy, chặn subset khi reorder và kiểm tra canPublish"),
      ],
      cms: [
        ok("adm-cms-cms-ok1", "Quản trị hoàn chỉnh bài viết, chuyên mục, chủ đề & câu hỏi FAQs song ngữ VI/EN + tự revalidate storefront"),
      ],
    },
  },
  {
    id: "adm-appointments",
    area: "admin",
    group: "Đơn hàng & Xưởng",
    name: "Quản lý Lịch hẹn tại tiệm",
    route: "/[locale]/admin/appointments (Chưa tạo)",
    status: "missing",
    dataSource: "Bảng Appointment đã có trong DB (mới đọc ở Dashboard)",
    summary: "Màn quản lý lịch khách hẹn tới tiệm lấy số đo hoặc thử áo: xác nhận, đổi giờ, phân thợ đo và hủy lịch.",
    features: ["Chưa có màn riêng — hiện mới chỉ đếm số lịch hôm nay ở Dashboard"],
    work: {
      fe: [
        todo("adm-apt-fe-1", "medium", "Dựng màn /admin/appointments (lịch theo ngày/tuần, lọc trạng thái, xác nhận/đổi giờ/hoàn tất)"),
      ],
      be: [
        ok("adm-apt-be-ok1", "Đã có sẵn model Appointment trong Prisma và truy vấn lịch hôm nay trên Dashboard"),
        todo("adm-apt-be-1", "medium", "Bổ sung Server Actions Admin + API Storefront đặt lịch và gửi email/SMS nhắc hẹn"),
      ],
      cms: [
        todo("adm-apt-cms-1", "low", "Cho phép cấu hình khung giờ nhận khách và ngày nghỉ của từng chi nhánh"),
      ],
    },
  },

  // ─── HẠ TẦNG, TÍCH HỢP & QA ─────────────────────────────────────────────────
  {
    id: "inf-pay-ship",
    area: "infra",
    group: "Tích hợp bên thứ ba",
    name: "Đối soát ngân hàng & Hãng vận chuyển",
    route: "Webhook BE + Tích hợp ngoài",
    status: "missing",
    dataSource: "Hiện đang xử lý thủ công tại Admin",
    summary: "Tự động hóa xác nhận tiền chuyển khoản và đồng bộ mã vận đơn thực tế để giảm thao tác tay cho nhân viên.",
    features: [
      "Đã có mã nội dung chuyển khoản chuẩn THIENCANH <mã> và kho lưu token đối tác mã hóa AES-256-GCM",
    ],
    work: {
      fe: [],
      be: [
        ok("inf-pay-be-ok1", "Đã chuẩn hóa nội dung CK THIENCANH <mã>, bút toán OrderPaymentEntry idempotent & mã hóa token đối tác"),
        todo("inf-pay-be-1", "high", "Xây endpoint webhook Casso/SePay có xác thực chữ ký, tự cộng paidAmount idempotent"),
        todo("inf-pay-be-2", "medium", "Xây webhook nhận trạng thái vận đơn (đang giao / giao thành công / hoàn hàng)"),
      ],
      cms: [],
    },
  },
  {
    id: "inf-qa-ops",
    area: "infra",
    group: "Chất lượng, Bảo mật & Vận hành",
    name: "Kiến trúc, Bảo mật, Kiểm thử & CI",
    route: "Toàn bộ monorepo",
    status: "partial",
    dataSource: "CI typecheck + lint xanh 6/6 workspace · Chưa có test tự động & format:check",
    summary: "Đảm bảo chuẩn bảo mật, tính đồng bộ hợp đồng FE↔BE, kiểm thử tự động và vận hành ổn định trên production.",
    features: [
      "Monorepo pnpm 6 workspace, TypeScript strict 100%, cùng origin qua Next.js rewrites",
      "Đã hoàn tất audit bảo mật & vá toàn bộ lỗi BE/FE Admin, đồng bộ 100% i18n VI/EN",
    ],
    work: {
      fe: [
        ok("inf-qa-fe-ok1", "Cưỡng chế ranh giới import bằng ESLint, đồng bộ 100% key VI/EN (471 mã lỗi errors.json)"),
        ok("inf-qa-fe-ok2", "Chuẩn hóa revalidatePath theo /[locale]/admin/... và kiểm tra UUID v4 trên toàn bộ 24 module Admin"),
        todo("inf-qa-fe-1", "low", "Chuẩn hóa toàn bộ chỗ gọi toLocaleString('vi-VN') ở Admin sang useFormatter() của next-intl"),
      ],
      be: [
        ok("inf-qa-be-ok1", "Phân quyền thư mục POST /api/upload (chặn CUSTOMER upload vào folder quản trị), ẩn error.message ở prod"),
        ok("inf-qa-be-ok2", "CI GitHub Actions kiểm tra db:generate → typecheck → lint (0 lỗi / 0 cảnh báo), Lua atomic rate-limit"),
        todo("inf-qa-be-1", "high", "Viết test tích hợp (Supertest) cho luồng Auth (Store + Admin) và unit test hàm tính tiền/cọc/voucher/sale"),
        todo("inf-qa-be-2", "medium", "Tạo cron job định kỳ dọn UserSession & OrderAccessToken đã hết hạn"),
        todo("inf-qa-be-3", "low", "Chạy 1 commit chuẩn hóa pnpm format toàn repo rồi bật format:check trong CI"),
        todo("inf-qa-be-4", "low", "Bổ sung mã KEY cho thông điệp Zod required thay vì câu tiếng Anh mặc định"),
      ],
      cms: [
        ok("inf-qa-cms-ok1", "Kiến trúc đa ngôn ngữ VI/EN nhất quán toàn DB (pickLocalized) và cache tag storefront (catalog, fabrics, cms)"),
      ],
    },
  },
];

const TRACKS: readonly DevTrack[] = ["fe", "be", "cms"];

/** Trải phẳng toàn bộ đầu mục công việc (cả đã hoàn thành và cần làm) của một màn hình */
export function flattenScreenWork(screen: DevScreenItem): DevFlatWorkItem[] {
  const result: DevFlatWorkItem[] = [];
  for (const track of TRACKS) {
    for (const item of screen.work[track]) {
      result.push({
        ...item,
        track,
        screenId: screen.id,
        screenName: screen.name,
        area: screen.area,
        route: screen.route,
      });
    }
  }
  return result;
}

/** Toàn bộ đầu mục công việc (đã xong + còn cần làm) của cả dự án */
export const DEV_ALL_WORK: DevFlatWorkItem[] = DEV_SCREENS.flatMap(flattenScreenWork);

# Mã phản hồi / lỗi module `cms`

## Thành công (200)
- `FAQS_FOUND`: Trả danh sách chủ đề và câu hỏi thường gặp đang bật.
- `ARTICLES_FOUND`: Trả danh sách bài viết đã đăng.
- `STORE_REVIEWS_FOUND`: Trả đánh giá cửa hàng đã duyệt và được ghim.
- `ARTICLE_FOUND`: Trả chi tiết một bài viết đã đăng theo slug.
- `STOREFRONT_SETTINGS_FOUND`: Trả cấu hình chung storefront đã chuẩn hóa. `siteVersion = 0` khi chưa có cấu hình lưu. `site.theme.seasonEvent` là sự kiện ghép với mùa đã chọn. `active` cho biết sự kiện có đang chạy theo giờ Việt Nam hay không.
  `shippingPayment` gồm điểm nhận hàng, điều kiện giao và thanh toán công khai. `shippingPaymentVersion = 0` khi chưa lưu chính sách.

## Lỗi
- `VALIDATION_ERROR` (400): Tham số truy vấn không hợp lệ.
- `ARTICLE_NOT_FOUND` (404): Không tìm thấy bài viết hoặc bài viết chưa đăng.
- `TOO_MANY_REQUESTS` (429): Vượt giới hạn tần suất gọi API.

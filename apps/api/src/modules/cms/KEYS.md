# Mã phản hồi / lỗi module `cms`

## Thành công (200)
- `FAQS_FOUND`: Trả danh sách chủ đề và câu hỏi thường gặp đang bật.
- `ARTICLES_FOUND`: Trả danh sách bài viết đã đăng.
- `ARTICLE_FOUND`: Trả chi tiết một bài viết đã đăng theo slug.
- `STOREFRONT_SETTINGS_FOUND`: Trả cấu hình storefront và chính sách giao hàng/thanh toán công khai (đã lược bỏ bí mật đối tác).

## Lỗi
- `VALIDATION_ERROR` (400): Tham số truy vấn không hợp lệ.
- `ARTICLE_NOT_FOUND` (404): Không tìm thấy bài viết hoặc bài viết chưa đăng.
- `TOO_MANY_REQUESTS` (429): Vượt giới hạn tần suất gọi API.

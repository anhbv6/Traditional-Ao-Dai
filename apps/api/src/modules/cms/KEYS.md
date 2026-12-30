# Mã phản hồi / lỗi module `cms`

## Thành công (200 / 201)
- `FAQS_FOUND`: Trả danh sách chủ đề có câu hỏi và câu hỏi thường gặp đang bật (hỗ trợ `?featured=true`).
- `ARTICLES_FOUND`: Trả danh sách bài viết đã đăng (kèm `isFeatured`, ưu tiên bài nổi bật trước).
- `STORE_REVIEWS_FOUND`: Trả đánh giá cửa hàng đã duyệt và được ghim.
- `ARTICLE_FOUND`: Trả chi tiết một bài viết đã đăng theo slug (kèm thống kê đánh giá, bình luận và trạng thái của người xem nếu đã đăng nhập).
- `ARTICLE_FEEDBACK_SAVED`: Đã lưu đánh giá Hữu ích / Chưa hữu ích hoặc chấm sao bài viết.
- `ARTICLE_COMMENT_CREATED` (201): Đã gửi bình luận hoặc phản hồi (trạng thái `PENDING` chờ quản trị viên duyệt).
- `ARTICLE_COMMENT_VOTED`: Đã cập nhật bình chọn cho bình luận bài viết.
- `ARTICLE_COMMENT_DELETED`: Đã xóa bình luận của chính mình.
- `STOREFRONT_SETTINGS_FOUND`: Trả cấu hình chung storefront đã chuẩn hóa. `siteVersion = 0` khi chưa có cấu hình lưu. `site.theme.seasonEvent` là sự kiện ghép với mùa đã chọn. `active` cho biết sự kiện có đang chạy theo giờ Việt Nam hay không.
  `shippingPayment` gồm điểm nhận hàng, điều kiện giao và thanh toán công khai. `shippingPaymentVersion = 0` khi chưa lưu chính sách.
- `LEGAL_DOCUMENT_FOUND`: Trả văn bản pháp lý công khai (`terms` hoặc `privacy`) kèm phiên bản và ngày hiệu lực.

## Lỗi
- `VALIDATION_ERROR` (400): Tham số truy vấn hoặc dữ liệu gửi lên không hợp lệ.
- `ARTICLE_COMMENT_CONTENT_TOO_SHORT` (400): Nội dung bình luận quá ngắn (tối thiểu 2 ký tự).
- `ARTICLE_COMMENT_CONTENT_TOO_LONG` (400): Nội dung bình luận vượt quá 500 ký tự.
- `ARTICLE_COMMENT_REPLY_NESTED` (400): Chỉ được trả lời bình luận gốc (tối đa 1 cấp phản hồi).
- `AUTHENTICATION_REQUIRED` (401): Cần đăng nhập để đánh giá hoặc bình luận bài viết.
- `ARTICLE_NOT_FOUND` (404): Không tìm thấy bài viết hoặc bài viết chưa đăng.
- `ARTICLE_COMMENT_NOT_FOUND` (404): Không tìm thấy bình luận.
- `LEGAL_DOCUMENT_NOT_FOUND` (404): Không tìm thấy văn bản pháp lý.
- `TOO_MANY_REQUESTS` (429): Vượt giới hạn tần suất gọi API.

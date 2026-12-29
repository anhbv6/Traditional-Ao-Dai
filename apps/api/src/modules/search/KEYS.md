# Danh sách KEY - Module Search

Tìm kiếm toàn cục & gợi ý thông minh trên Header Storefront. Mã dùng lại: `VALIDATION_ERROR`, `SEARCH_QUERY_TOO_LONG`, `INVALID_LIMIT`, `TOO_MANY_REQUESTS`.

---

## 1. Success Keys (Mã thành công)

| KEY | HTTP Status | Tiếng Việt (Vietnamese) | English Meaning | Ngữ cảnh sử dụng / Description |
| :--- | :---: | :--- | :--- | :--- |
| `SEARCH_RESULTS_FOUND` | 200 | Đã tải kết quả tìm kiếm | Search results loaded | GET /search |
| `SEARCH_TRACKED` | 200 | Đã ghi nhận từ khóa tìm kiếm | Search keyword tracked | POST /search/track |

---

## 2. Thuật toán & Bảo mật
- **Từ khóa phổ biến (`popularKeywords`):** Redis Sorted Set trượt 7 ngày với trọng số suy giảm theo ngày ($0.78^d$, chống spam theo IP 5 phút) + bổ sung bằng ứng viên thực chấm điểm từ doanh số danh mục / bộ sưu tập / chất liệu / thuộc tính — không dùng danh sách mock.
- **Gợi ý sản phẩm (`featuredProducts`):** Hybrid scoring kết hợp doanh số $\ln(1+\text{sold})$, đánh giá Bayesian ($\text{prior}=4.2, w=3$), độ mới 30 ngày, `SaleEvent`, độ tương đồng nội dung từ Wishlist/Giỏ hàng (`context`) + từ khóa gần đây (`recent`), loại trừ sản phẩm đã trong giỏ (`exclude`) và đa dạng hóa danh mục.
- Response có tín hiệu cá nhân hóa trả `Cache-Control: private, no-store`; response ẩn danh trả `public, s-maxage=30, stale-while-revalidate=120`.

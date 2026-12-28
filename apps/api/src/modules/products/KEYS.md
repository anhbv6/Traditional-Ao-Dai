# Mã phản hồi danh mục sản phẩm

## Thành công
- `CATALOG_FOUND` (200) — danh sách sản phẩm công khai (có tìm kiếm, lọc đa chiều, sắp xếp, phân trang `meta`, bộ sưu tập, ưu đãi và bộ lọc động `filters`).
- `PRODUCT_FILTERS_FOUND` (200) — cây danh mục cha/con và toàn bộ dữ liệu bộ lọc động của sản phẩm (có hỗ trợ thu hẹp theo ngữ cảnh và `includeEmpty`).
- `PRODUCT_FOUND` (200) — chi tiết sản phẩm và đánh giá đã duyệt.
- `PRODUCT_REVIEWS_FOUND` (200) — danh sách đánh giá & phản hồi công khai của sản phẩm (có thống kê phân bố sao `summary`, phân trang `meta` và quyền gửi đánh giá `viewer`).
- `PRODUCT_REVIEW_CREATED` (201) — đã gửi đánh giá sản phẩm (mặc định trạng thái `PENDING` chờ quản trị duyệt).
- `PRODUCT_REVIEW_DELETED` (200) — khách hàng đã xóa mềm đánh giá của chính mình.
- `PRODUCT_REVIEW_VOTE_UPDATED` (200) — đã cập nhật bình chọn hữu ích / không hữu ích (hoặc gỡ bình chọn) cho đánh giá.
- `PRODUCT_REVIEW_REPLY_CREATED` (201) — đã gửi bình luận phản hồi 1 cấp dưới đánh giá (mặc định trạng thái `PENDING` chờ quản trị duyệt).
- `PRODUCT_REVIEW_REPLY_DELETED` (200) — khách hàng đã xóa mềm phản hồi của chính mình.
- `PRODUCT_REVIEW_REPLY_VOTE_UPDATED` (200) — đã cập nhật bình chọn hữu ích / không hữu ích (hoặc gỡ bình chọn) cho phản hồi.

## Lỗi nghiệp vụ & xác thực tham số
- `PRODUCT_NOT_FOUND` (404) — sản phẩm không tồn tại hoặc đã ẩn.
- `PRODUCT_REVIEW_NOT_FOUND` (404) — đánh giá không tồn tại, chưa được công bố hoặc đã bị xóa.
- `PRODUCT_REVIEW_REPLY_NOT_FOUND` (404) — bình luận phản hồi không tồn tại hoặc đã bị xóa.
- `ORDER_ITEM_NOT_FOUND` (404) — món hàng đính kèm đánh giá không tồn tại hoặc không thuộc tài khoản hiện tại.
- `ORDER_NOT_DELIVERED_FOR_REVIEW` (400) — chỉ có thể gắn đơn hàng đã giao thành công (`DELIVERED`) vào đánh giá.
- `ORDER_ITEM_ALREADY_REVIEWED` (409) — món hàng trong đơn này đã được đánh giá trước đó.
- `REVIEW_ALREADY_SUBMITTED` (409) — tài khoản đã gửi đánh giá cho sản phẩm này (chưa có đơn hàng đã giao mới để đánh giá thêm).
- `FORBIDDEN_REVIEW_ACTION` (403) — không có quyền thao tác trên đánh giá hoặc phản hồi của người khác.
- `ACCOUNT_INACTIVE` (403) — tài khoản đang bị khóa hoặc chưa kích hoạt, không thể gửi tương tác.
- `UNAUTHORIZED` (401) — chưa đăng nhập hoặc phiên đăng nhập không hợp lệ.
- `VALIDATION_ERROR` (400) — lỗi chung khi tham số đầu vào không hợp lệ, đi kèm mã chi tiết theo từng trường:
  - `SEARCH_QUERY_TOO_LONG` — từ khóa tìm kiếm vượt quá 120 ký tự.
  - `FILTER_ITEMS_TOO_MANY` — vượt quá 20 giá trị cho một nhóm bộ lọc.
  - `INVALID_PRODUCT_GROUP` — nhóm hàng không hợp lệ (`AO_DAI`, `PANTS`, `ACCESSORY`, `FOOTWEAR`, `MATERIAL`).
  - `INVALID_SALE_MODE` — hình thức bán không hợp lệ (`SINGLE`, `SET`, `CUSTOM`).
  - `INVALID_PURCHASE_TYPE` — hình thức mua không hợp lệ (`ready`, `custom`).
  - `INVALID_SORT_OPTION` — kiểu sắp xếp danh sách sản phẩm không hợp lệ.
  - `INVALID_REVIEW_SORT` — kiểu sắp xếp đánh giá không hợp lệ (`newest`, `highest`, `lowest`, `helpful`).
  - `INVALID_BOOLEAN_PARAM` — tham số đúng/sai không hợp lệ (`true`/`false`/`1`/`0`).
  - `PRODUCT_PRICE_INVALID` — giá lọc phải là số nguyên không âm.
  - `PRICE_RANGE_INVALID` — `minPrice` lớn hơn `maxPrice`.
  - `INVALID_PAGE` — số trang không hợp lệ (>= 1).
  - `INVALID_LIMIT` — số phần tử mỗi trang không hợp lệ.
  - `REVIEW_RATING_INVALID` — số sao đánh giá phải là số nguyên từ 1 đến 5.
  - `REVIEW_TITLE_TOO_LONG` — tiêu đề đánh giá vượt quá 140 ký tự.
  - `REVIEW_COMMENT_REQUIRED` — thiếu nội dung đánh giá.
  - `REVIEW_COMMENT_TOO_SHORT` — nội dung đánh giá tối thiểu 5 ký tự.
  - `REVIEW_COMMENT_TOO_LONG` — nội dung đánh giá vượt quá 2000 ký tự.
  - `REVIEW_MEDIA_TOO_MANY` — tối đa 5 ảnh/video cho mỗi đánh giá.
  - `INVALID_MEDIA_URL` — đường dẫn ảnh/video không hợp lệ (chỉ chấp nhận URL `https://`).
  - `PRODUCT_REVIEW_REPLY_REQUIRED` — thiếu nội dung bình luận phản hồi.
  - `REVIEW_REPLY_TOO_SHORT` — nội dung phản hồi tối thiểu 2 ký tự.
  - `REVIEW_REPLY_TOO_LONG` — nội dung phản hồi vượt quá 1000 ký tự.
  - `INVALID_VOTE_VALUE` — giá trị bình chọn không hợp lệ (`LIKE`, `DISLIKE`, hoặc `null`).
- `TOO_MANY_REQUESTS` (429) — vượt giới hạn tần suất gọi API.

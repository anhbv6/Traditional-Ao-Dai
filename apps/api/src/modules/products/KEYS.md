# Mã phản hồi danh mục sản phẩm

## Thành công
- `CATALOG_FOUND` (200) — danh sách sản phẩm công khai (có tìm kiếm, lọc đa chiều, sắp xếp, phân trang `meta`, bộ sưu tập, ưu đãi và bộ lọc động `filters`).
- `PRODUCT_FILTERS_FOUND` (200) — cây danh mục cha/con và toàn bộ dữ liệu bộ lọc động của sản phẩm (có hỗ trợ thu hẹp theo ngữ cảnh và `includeEmpty`).
- `PRODUCT_FOUND` (200) — chi tiết sản phẩm và đánh giá đã duyệt.

## Lỗi nghiệp vụ & xác thực tham số
- `PRODUCT_NOT_FOUND` (404) — sản phẩm không tồn tại hoặc đã ẩn.
- `VALIDATION_ERROR` (400) — lỗi chung khi tham số đầu vào không hợp lệ, đi kèm mã chi tiết theo từng trường:
  - `SEARCH_QUERY_TOO_LONG` — từ khóa tìm kiếm vượt quá 120 ký tự.
  - `FILTER_ITEMS_TOO_MANY` — vượt quá 20 giá trị cho một nhóm bộ lọc.
  - `INVALID_PRODUCT_GROUP` — nhóm hàng không hợp lệ (`AO_DAI`, `PANTS`, `ACCESSORY`, `FOOTWEAR`, `MATERIAL`).
  - `INVALID_SALE_MODE` — hình thức bán không hợp lệ (`SINGLE`, `SET`, `CUSTOM`).
  - `INVALID_PURCHASE_TYPE` — hình thức mua không hợp lệ (`ready`, `custom`).
  - `INVALID_SORT_OPTION` — kiểu sắp xếp không hợp lệ.
  - `INVALID_BOOLEAN_PARAM` — tham số đúng/sai không hợp lệ (`true`/`false`/`1`/`0`).
  - `PRODUCT_PRICE_INVALID` — giá lọc phải là số nguyên không âm.
  - `PRICE_RANGE_INVALID` — `minPrice` lớn hơn `maxPrice`.
  - `INVALID_PAGE` — số trang không hợp lệ (>= 1).
  - `INVALID_LIMIT` — số phần tử mỗi trang không hợp lệ (1–100).
- `TOO_MANY_REQUESTS` (429) — vượt giới hạn tần suất gọi API.

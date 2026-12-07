# Tài liệu Phân quyền & Nhân sự (`staff` / `rolePermissions`)

> Tài liệu mô tả nghiệp vụ, mô hình dữ liệu PostgreSQL (Prisma), cơ chế kiểm soát truy cập 3 lớp (RBAC) và luồng xử lý của phân hệ **Nhân sự** (`/admin/staff`) và **Phân quyền** (`/admin/settings/permissions`) trong khu quản trị **Thiên Canh**.

---

## 1. Tổng quan nghiệp vụ & nguyên tắc thiết kế

### 1.1. Mô hình "Một tài khoản, hai khu"
- Hệ thống dùng chung bảng `User` cho cả khách hàng và nhân sự nội bộ (`Role`: `CUSTOMER`, `STAFF`, `ADMIN`).
- Mọi vai trò đều có thể đăng nhập storefront (`aud = "store"`, `UserSession.kind = STORE`) để mua hàng như khách bình thường.
- Chỉ `STAFF` và `ADMIN` vào được khu quản trị (`/admin/*`, `aud = "admin"`, `UserSession.kind = ADMIN`). Hai khu dùng phiên độc lập — token của khu này bị từ chối ở khu kia.

### 1.2. Phân quyền theo năng lực công việc (`Permission[]`)
Thay vì ép nhân viên vào một vai trò cứng nhắc gây phức tạp khi kiêm nhiệm ở tiệm may nhỏ, quyền hạn được tách thành **2 tầng rành mạch**:
1. **Vai trò hệ thống (`User.role`)**:
   - `ADMIN` (Super Admin): toàn quyền mọi module nghiệp vụ và cấu hình (trừ màn `approvalMine` gắn cờ `staffOnly`). Tài khoản nhân sự và bảng phân quyền chỉ do `ADMIN` quản lý.
   - `STAFF` (Nhân viên): mặc định `permissions = []` (chỉ vào được Tổng quan ở mức tối thiểu và màn *Yêu cầu của tôi*). Quyền làm việc thực tế phụ thuộc hoàn toàn vào mảng `User.permissions`.
   - `CUSTOMER`: bị từ chối truy cập khu quản trị ở mọi lớp (`INVALID_CREDENTIALS` khi đăng nhập `/admin/login`).
2. **Quyền chi tiết (`User.permissions: Permission[]`)** — 5 quyền nghiệp vụ:
   - `MANAGE_ORDERS`: xử lý đơn hàng, bảo hành/đổi trả, tra cứu khách hàng & số đo may đo.
   - `UPDATE_TAILORING`: cập nhật tiến độ cắt, may, thêu, ủi tại xưởng may.
   - `MANAGE_INVENTORY`: bộ sưu tập, loại sản phẩm, bảng size mẫu, chất liệu vải, thuộc tính, sản phẩm, tồn kho SKU, kho cây vải và lịch sử biến động.
   - `MANAGE_CONTENT`: bài viết tin tức, chuyên mục bài viết và câu hỏi thường gặp (FAQ).
   - `VIEW_REPORTS`: xem các số liệu / báo cáo doanh thu trên Tổng quan.

### 1.3. Vai trò mẫu (`RoleTemplate`) — bộ quyền gợi ý
- Bảng `RoleTemplate` lưu các bộ quyền mẫu theo vị trí công việc thực tế tại tiệm (`SALES`, `WORKSHOP`, `STOCK`, `CONTENT`, `STORE_MANAGER`), hỗ trợ song ngữ VI/EN và thứ tự hiển thị (`order`).
- Vai trò mẫu **chỉ là preset cấp nhanh** trong UI Phân quyền; khi áp mẫu (hoặc tích thêm/bớt từng ô), danh sách quyền cuối cùng vẫn được ghi thẳng vào `User.permissions`. Nhờ vậy:
  - Nhân viên kiêm nhiệm nhiều mảng không bị khóa vào một vai trò duy nhất.
  - Kiểm tra quyền mỗi request không cần JOIN bảng trung gian.
  - Bảng phân quyền tự so khớp (`matchTemplate`) để hiển thị nhân viên đang khớp mẫu nào hay đang dùng bộ quyền tùy chỉnh.

---

## 2. Kiến trúc dữ liệu (Database Schema)

### 2.1. Sơ đồ quan hệ (ER Diagram)

```mermaid
erDiagram
    User ||--o{ UserSession : "has sessions (STORE / ADMIN)"
    User ||--o{ AuditLog : "actor (actorId)"
    User ||--o{ TailoringLog : "staff (staffId)"
    User ||--o{ ApprovalRequest : "requestedBy / reviewedBy"
    RoleTemplate }o..o{ Permission : "presets for User.permissions"

    User {
        string id PK "UUID"
        string email UK "Chữ thường (CHECK constraint)"
        datetime emailVerifiedAt
        string phone UK
        string passwordHash
        datetime passwordChangedAt
        enum role "CUSTOMER | STAFF | ADMIN"
        enum_array permissions "Permission[] - nguồn kiểm tra quyền runtime"
        datetime permissionsUpdatedAt "Lần gần nhất cấp / thu hồi quyền"
        enum status "ACTIVE | LOCKED | DELETED"
        datetime lockedAt
        string lockedReason
        datetime lastLoginAt
        datetime createdAt
        datetime updatedAt
    }

    RoleTemplate {
        string id PK "UUID"
        string code UK "SALES | WORKSHOP | STOCK | CONTENT | STORE_MANAGER | ..."
        string name "Tên tiếng Việt"
        string nameEn "Tên tiếng Anh"
        string description
        string descriptionEn
        enum_array permissions "Permission[] mặc định của mẫu"
        int order
        boolean isSystem "true với 5 mẫu mặc định"
        datetime createdAt
        datetime updatedAt
    }

    UserSession {
        string id PK "UUID"
        string userId FK
        enum kind "STORE | ADMIN"
        string refreshTokenHash UK "null với phiên ADMIN"
        string familyId
        boolean rememberMe
        datetime lastUsedAt "Kiểm tra idle timeout > 8h"
        datetime expiresAt
        datetime revokedAt "Thu hồi ngay khi khóa / xóa phiên"
    }

    AuditLog {
        string id PK "UUID"
        string actorId FK "onDelete: SetNull"
        string action "STAFF_CREATED | STAFF_PERMISSIONS_UPDATED | STAFF_LOCKED | STAFF_UNLOCKED | STAFF_PASSWORD_RESET"
        string targetType "USER | ROLE_TEMPLATE | ..."
        string targetId "UUID nhân viên bị tác động"
        json metadata "before / after / permissions / reason"
        string ipAddress "Từ X-Forwarded-For"
        datetime createdAt
    }

    TailoringLog {
        string id PK "UUID"
        string orderId FK
        string staffId FK "Nhân viên thao tác tại xưởng"
        enum status
        string note
        datetime createdAt
    }
```

### 2.2. Chi tiết các bảng & chỉ mục (Indexes)

| Bảng / Trường | Mục đích & Ràng buộc |
| :--- | :--- |
| **`User`** | Lưu tài khoản tập trung. Index `@@index([role, status])` phục vụ truy vấn danh sách nhân viên (`role = 'STAFF'`, `status != 'DELETED'`). |
| `User.permissions` | Mảng enum `Permission[] @default([])` — nguồn sự thật duy nhất khi `checkAuthAdmin()` kiểm tra quyền mỗi request. |
| `User.permissionsUpdatedAt` | `DateTime?` — cập nhật mỗi khi tạo nhân viên (`createStaffAction`) hoặc thay đổi quyền (`updateStaffPermissionAction`, `updateStaffPermissionsBatchAction`). |
| `User.lockedAt` / `lockedReason` | Đánh dấu thời điểm khóa (`LOCKED`); mọi phiên hiện tại của nhân viên bị xóa ngay lập tức. |
| **`RoleTemplate`** | Danh mục vai trò mẫu (5 mẫu hệ thống `isSystem = true` được seed qua migration & `seedAccounts()`). Index `@@index([order])` giữ thứ tự menu ổn định. |
| **`UserSession`** | Phiên đăng nhập tách biệt theo `kind` (`STORE` \| `ADMIN`). Index `@@index([userId, kind, revokedAt])` tối ưu truy vấn đếm / kiểm tra phiên `ADMIN` đang hoạt động (`revokedAt IS NULL`) trong `checkAuthAdmin()` và `getStaffDetailQuery()`. |
| **`AuditLog`** | Nhật ký bất biến (chỉ thêm, không `updatedAt`). Index `@@index([actorId, createdAt])` tối ưu đếm số thao tác 30 ngày của nhân viên (`activityStats`); `@@index([targetType, action, createdAt])` tối ưu lịch sử phân quyền (`getRolePermissionsQuery`); `@@index([targetType, targetId])` tra cứu theo đối tượng. |

---

## 3. Cơ chế bảo vệ 3 lớp & Ma trận quyền

Mọi màn hình và dữ liệu quản trị đều dùng chung **nguồn quy tắc duy nhất** tại `apps/web/src/features/admin/core/session/permissions.ts` (`ADMIN_MODULE_ACCESS`, `ADMIN_ACTION_ACCESS`, `canAccess`).

```text
Request / Action từ trình duyệt
  │
  ├─ Lớp 1: Next.js Proxy (src/proxy.ts)
  │    └─ Xác minh chữ ký RS256 của cookie httpOnly `admin_token` (aud = "admin").
  │       Chặn sớm chuyển hướng về /admin/login nếu thiếu hoặc sai token.
  │       (Không kiểm tra quyền chi tiết tại Edge — ủy quyền về lớp 2 & 3).
  │
  ├─ Lớp 2: Server Component Page (`requireAdminPage(ADMIN_MODULE_ACCESS.<module>)`)
  │    └─ `checkAuthAdmin()` đọc DB trực tiếp (User + UserSession chưa thu hồi, còn hạn, idle <= 8h).
  │       Cập nhật `lastUsedAt` nếu quá ngưỡng làm mới (60s).
  │       Kiểm tra `canAccess(user, rule)`: không đủ quyền -> render <ForbiddenView />.
  │
  └─ Lớp 3: Server Action (`authorizeAdminAction(rule)` + `parseActionInput(schema, raw)`)
       └─ Luôn kiểm tra lại phiên DB & quyền ở dòng đầu tiên (vì Server Action là HTTP endpoint công khai).
          `actorId` luôn lấy từ `auth.user.id`, tuyệt đối không nhận từ client.
          Thao tác nhạy cảm ghi `AuditLog` qua `recordAudit()` sau khi DB thành công.
```

### 3.1. Phân quyền theo Module (`ADMIN_MODULE_ACCESS`)

| Nhóm | Module (`AdminModule`) | Đường dẫn chính | Quyền yêu cầu |
| :--- | :--- | :--- | :--- |
| **Tổng quan** | `dashboard` | `/admin` | Mọi `STAFF`/`ADMIN` (từng khối trong dashboard kiểm tra `MANAGE_ORDERS`, `UPDATE_TAILORING`, `MANAGE_INVENTORY`, `VIEW_REPORTS`) |
| **Danh mục** | `collections`, `categories`, `sizeCharts`, `materials`, `attributes` | `/admin/catalog/*` | `MANAGE_INVENTORY` |
| **Sản phẩm & Kho** | `products`, `inventory`, `fabrics`, `inventoryHistory` | `/admin/products`, `/admin/inventory/*` | `MANAGE_INVENTORY` |
| **Đơn hàng & Xưởng** | `tailoring` | `/admin/tailoring` | `UPDATE_TAILORING` |
| | `orders`, `returns` | `/admin/orders`, `/admin/returns` | `MANAGE_ORDERS` |
| **Khách hàng** | `customers` | `/admin/customers` | `MANAGE_ORDERS` |
| **Nhân sự & Phân quyền** | `staff`, `rolePermissions` | `/admin/staff`, `/admin/settings/permissions` | **`ADMIN` duy nhất (`{ role: "ADMIN" }`)** |
| **Khuyến mãi & Cấu hình** | `vouchers`, `saleEvents`, `shippingPayment` | `/admin/vouchers`, `/admin/sale-events`, `/admin/settings/*` | **`ADMIN` duy nhất (`{ role: "ADMIN" }`)** |
| **Phê duyệt** | `approvals`, `approvalHistory` | `/admin/approvals`, `/admin/approvals/history` | **`ADMIN` duy nhất (`{ role: "ADMIN" }`)** |
| | `approvalMine` | `/admin/approvals/mine` | Mọi `STAFF` (`staffOnly: true` — `ADMIN` không thấy) |
| **Nội dung CMS** | `cms` | `/admin/cms` | `MANAGE_CONTENT` |

### 3.2. Phân quyền theo Hành động riêng (`ADMIN_ACTION_ACCESS`)
- `customerLock`: `{ role: "ADMIN" }` — Nhân viên bán hàng (`MANAGE_ORDERS`) xem được khách hàng nhưng chỉ Super Admin mới khóa/mở khóa được tài khoản khách.
- `dashboardRevenue`: `{ permission: "VIEW_REPORTS" }` — Chỉ hiển thị khối doanh thu / biểu đồ cho người có quyền báo cáo.

---

## 4. Nghiệp vụ chi tiết theo màn hình

### 4.1. Danh sách nhân sự (`/admin/staff` — `StaffBoard` & `CreateStaffDialog`)
- Hiển thị tất cả tài khoản `role = STAFF`, `status != DELETED`. **Super Admin (`ADMIN`) không xuất hiện** trong danh sách này để tránh tự sửa/tự khóa nhầm.
- Lọc theo trạng thái (`ALL`, `ACTIVE`, `LOCKED`), lọc theo từng `Permission`, tìm theo tên / email / số điện thoại.
- Mỗi dòng hiển thị:
  - Tóm tắt bộ quyền hiện tại (`PermissionSummary`).
  - Lần đăng nhập gần nhất (`lastLoginAt`) và số thao tác 30 ngày (`activity30d` = tổng `AuditLog` theo `actorId` + `TailoringLog` theo `staffId`).
- **Tạo nhân viên mới (`CreateStaffDialog` → `createStaffAction`)**:
  - Super Admin nhập họ tên, email (bắt buộc), SĐT (tùy chọn), mật khẩu và bộ quyền khởi tạo (mặc định gợi ý `MANAGE_ORDERS`, `UPDATE_TAILORING`).
  - Email do `ADMIN` tạo được đánh dấu `emailVerifiedAt = now` ngay để nhân viên đăng nhập được.
  - Ghi `AuditLog` (`action: "STAFF_CREATED"`, `targetType: "USER"`, `metadata: { permissions }`).

### 4.2. Hồ sơ nhân viên (`/admin/staff/[id]` — `StaffDetail`)
- Điều chỉnh từng quyền riêng lẻ bằng công tắc `AdminSwitch` và công tắc **Khóa tài khoản** trên bản nháp ở client — chỉ gọi `updateStaffDetailAction` (chạy trong một transaction) khi bấm **Lưu thay đổi**; có nút **Hoàn tác** để khôi phục về trạng thái đã lưu. Mỗi quyền hiển thị sẵn danh sách màn hình mở được (tính tự động qua `modulesForPermission()` từ `ADMIN_MODULE_ACCESS`).
- Xem số phiên quản trị đang hoạt động (`activeSessions`), 30 hoạt động gần nhất (gộp `AuditLog` + `TailoringLog`) hiển thị dạng **timeline**, nút **Đặt lại mật khẩu** (mở dialog) và công tắc **Khóa tài khoản** đặt ngay dưới khối **Truy cập & phiên**.
- **Bảo vệ tự khóa**: `toggleStaffActiveAction` và `updateStaffDetailAction` từ chối nếu `userId === auth.user.id` (`CANNOT_DEACTIVATE_SELF`), và chỉ thao tác trên `role = STAFF` (`STAFF_ONLY_OPERATION`).
- **Hiệu lực thu hồi tức thì**: khi khóa tài khoản (`LOCKED`) hoặc đặt lại mật khẩu, `userSession.deleteMany({ where: { userId } })` xóa toàn bộ phiên ở **cả khu Storefront lẫn Admin**, nên request kế tiếp vào `/admin` bị chặn ngay lập tức.

### 4.3. Ma trận phân quyền (`/admin/settings/permissions` — `RolePermissionsBoard`)
- Bố cục tách làm **2 tab** để màn hình chính tập trung vào phân quyền: **Bảng phân quyền** (lọc trạng thái + tìm kiếm + bảng ma trận) và **Lịch sử thay đổi**.
- **Bảng ma trận nhân viên × 5 quyền**:
  - Chỉnh sửa trên **bản nháp (draft)** ở client: ô vừa tích thêm có nền xanh lá (`emerald`), ô sắp thu hồi có nền đỏ nhạt (`rose`).
  - Tiêu đề cột hiển thị gọn 1 dòng gồm tên quyền ngắn + tooltip ⓘ giải thích phạm vi module và số nhân viên `ACTIVE` đang nắm quyền đó (chấm đỏ cảnh báo khi không có ai giữ).
  - Cảnh báo (`orphan`) nếu có quyền nghiệp vụ không còn bất kỳ nhân viên đang hoạt động nào nắm giữ.
  - Áp nhanh vai trò mẫu từ bảng `RoleTemplate` (trên từng dòng hoặc hàng loạt cho các dòng đang chọn), cấp tất cả / thu hồi tất cả / hoàn tác từng người.
- **Lưu hàng loạt theo Transaction (`updateStaffPermissionsBatchAction`)**:
  - Trước khi lưu, hiện hộp thoại xác nhận tóm tắt những nhân viên nào được thêm/bớt quyền nào.
  - Server lọc bỏ các dòng không thực sự thay đổi (`samePermissions`), kiểm tra toàn bộ `userId` đều là `STAFF` chưa xóa, cập nhật `permissions` và `permissionsUpdatedAt` trong một `prisma.$transaction(...)`, rồi ghi từng dòng `AuditLog` (`STAFF_PERMISSIONS_UPDATED`, `metadata: { before, after }`).
- **Xem trước menu ("Xem như nhân viên" — `PermissionPreviewDialog`)**:
  - Mở dưới dạng dialog khi chọn **Chi tiết nhân viên** trong menu `⋯`; bấm trực tiếp vào tên nhân sự trên bảng sẽ chuyển sang màn hồ sơ chi tiết `/admin/staff/[id]`.
- **Lịch sử phân quyền (`PermissionHistory`)**:
  - Đặt ở tab **Lịch sử thay đổi**, đọc 20 bản ghi `AuditLog` gần nhất (`STAFF_PERMISSIONS_UPDATED` & `STAFF_CREATED`, `targetType = "USER"`), tính toán chênh lệch `added` / `removed` để hiển thị dạng timeline có phân trang.

---

## 5. Tài liệu kỹ thuật module `apps/web/src/features/admin/modules/staff/`

| Thành phần | Tệp | Vai trò |
| :--- | :--- | :--- |
| **RBAC Core** | `core/session/permissions.ts` | Định nghĩa `STAFF_PERMISSIONS`, `AdminModule`, `ADMIN_MODULE_ACCESS`, `ADMIN_ACTION_ACCESS`, `canAccess()` |
| **Auth Server** | `core/server/adminAuth.server.ts` | `checkAuthAdmin()`, `authorizeAdminAction()`, `requireAdminPage()` |
| **Audit Server** | `core/server/audit.server.ts` | `recordAudit()` ghi `AuditLog` kèm `ipAddress` từ `X-Forwarded-For` |
| **Schemas** | `modules/staff/schemas/staff.schemas.ts` | `permissionsSchema`, `updateStaffPermissionSchema`, `toggleStaffActiveSchema`, `resetStaffPasswordSchema`, `createStaffSchema`, `updateStaffPermissionsBatchSchema` |
| **Queries** | `modules/staff/queries/staff.queries.ts` | `getStaffListQuery`, `getStaffBoardQuery`, `getStaffDetailQuery`, `getRolePermissionsQuery` (đọc `User`, `RoleTemplate`, `AuditLog`, `TailoringLog`, `UserSession`) |
| **Actions** | `modules/staff/actions/staff.actions.ts` | `getStaffListAction`, `updateStaffPermissionAction`, `toggleStaffActiveAction`, `resetStaffPasswordAction`, `createStaffAction`, `updateStaffPermissionsBatchAction` |
| **Utils** | `modules/staff/utils/roleTemplates.ts`, `permissionScope.ts` | `ROLE_TEMPLATES` (fallback), `normalizePermissions`, `samePermissions`, `matchTemplate`, `modulesForPermission` |
| **Components** | `components/list/StaffBoard.tsx`, `detail/StaffDetail.tsx`, `permissions/RolePermissionsBoard.tsx`, `PermissionPreview.tsx`, `PermissionHistory.tsx`, `shared/*` | Giao diện danh sách nhân sự, chi tiết nhân viên, ma trận phân quyền, xem trước menu và lịch sử phân quyền |

### 5.1. Mã lỗi & Phản hồi (`errors.json` / `Staff.actions`)
- `UNAUTHORIZED`, `FORBIDDEN`: phiên không hợp lệ hoặc không đủ quyền `ADMIN` / `Permission`.
- `STAFF_LIST_FAILED`: lỗi đọc danh sách nhân viên.
- `STAFF_ONLY_OPERATION`: cố gắng sửa/khóa/đặt lại mật khẩu cho đối tượng không phải `STAFF` (vd. `ADMIN` hoặc không tồn tại).
- `CANNOT_DEACTIVATE_SELF`: tự khóa chính mình.
- `EMAIL_ALREADY_EXISTS`, `PHONE_ALREADY_EXISTS`: trùng email hoặc SĐT khi tạo nhân viên mới.
- `STAFF_CREATE_FAILED`, `STAFF_PERMISSION_UPDATE_FAILED`, `STAFF_STATUS_UPDATE_FAILED`, `STAFF_PASSWORD_RESET_FAILED`: lỗi giao dịch Prisma.

### 5.2. Seed & Migration liên quan
- Migration tạo bảng & dữ liệu mẫu: `packages/db/prisma/migrations/20261202151500_improve_staff_permissions_schema/migration.sql` (thêm `RoleTemplate`, `User.permissionsUpdatedAt`, index tối ưu cho `AuditLog` và `UserSession`, seed 5 `RoleTemplate` hệ thống + backfill `permissionsUpdatedAt`).
- Seed idempotent: `packages/db/prisma/seed/accounts.ts` (`seedRoleTemplates()` luôn chạy cả khi `SEED_DEMO_DATA=false`; tài khoản `staff@aodai.local` demo được tạo khi `demo = true`).

---

## 6. Bảo mật, Vận hành & Giới hạn hiện tại

1. **Bảo mật bắt buộc**:
   - Không lưu `ADMIN` trong bảng `Staff` và không trả `passwordHash` ra bất kỳ query/action nào (`STAFF_MEMBER_SELECT` lọc tường minh).
   - Mọi Server Action đều gọi `authorizeAdminAction(ADMIN_MODULE_ACCESS.*)` ở dòng đầu tiên trước khi validate input.
   - Đổi `permissions` của `STAFF` có hiệu lực ở request kế tiếp mà không cần ép đăng xuất vì `checkAuthAdmin()` đọc `User.permissions` trực tiếp từ DB mỗi request.
   - Đặt `TRUST_PROXY` đúng ở production để `X-Forwarded-For` trong `AuditLog.ipAddress` không bị giả mạo.
2. **Giới hạn hiện tại (chưa mở rộng ở pha này)**:
   - Giao diện quản trị hiện đọc danh sách `RoleTemplate` từ DB để áp nhanh, chưa mở form CRUD tạo/sửa/xóa vai trò mẫu tùy chỉnh trực tiếp trên UI (`/admin/settings/permissions`).
   - Nút khóa tài khoản (`LockStaffDialog`) chưa bắt buộc nhập `lockedReason` cho nhân sự (trường DB `User.lockedReason` đã sẵn sàng nếu cần bổ sung giống bên Khách hàng).
   - `PermissionHistory` mặc định lấy 20 bản ghi gần nhất để giữ trang nhẹ; cần xem sâu hơn có thể mở rộng bộ lọc hoặc trang nhật ký hệ thống riêng sau.

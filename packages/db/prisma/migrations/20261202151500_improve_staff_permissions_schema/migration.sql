-- DropIndex
DROP INDEX "AuditLog_actorId_idx";

-- DropIndex
DROP INDEX "UserSession_userId_kind_idx";

-- AlterTable
ALTER TABLE "ArticleCategory" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "FaqTopic" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "permissionsUpdatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "RoleTemplate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "description" TEXT,
    "descriptionEn" TEXT,
    "permissions" "Permission"[] DEFAULT ARRAY[]::"Permission"[],
    "order" INTEGER NOT NULL DEFAULT 0,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoleTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RoleTemplate_code_key" ON "RoleTemplate"("code");

-- CreateIndex
CREATE INDEX "RoleTemplate_order_idx" ON "RoleTemplate"("order");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_action_createdAt_idx" ON "AuditLog"("targetType", "action", "createdAt");

-- CreateIndex
CREATE INDEX "UserSession_userId_kind_revokedAt_idx" ON "UserSession"("userId", "kind", "revokedAt");

-- Seed 5 vai trò mẫu hệ thống mặc định (idempotent)
INSERT INTO "RoleTemplate" ("id", "code", "name", "nameEn", "description", "descriptionEn", "permissions", "order", "isSystem", "createdAt", "updatedAt")
VALUES
  (
    gen_random_uuid()::text,
    'SALES',
    'Bán hàng & chăm khách',
    'Sales & customer care',
    'Xử lý đơn hàng, tra cứu khách hàng và số đo may đo',
    'Handle orders, look up customers and tailoring measurements',
    ARRAY['MANAGE_ORDERS']::"Permission"[],
    1,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid()::text,
    'WORKSHOP',
    'Thợ xưởng',
    'Workshop tailor',
    'Cập nhật công đoạn cắt, may, thêu và hoàn thiện tại xưởng',
    'Update cutting, sewing, embroidery, and finishing stages',
    ARRAY['UPDATE_TAILORING']::"Permission"[],
    2,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid()::text,
    'STOCK',
    'Kho & sản phẩm',
    'Stock & products',
    'Quản lý danh mục, sản phẩm, tồn kho SKU, kho vải và bảng size',
    'Manage catalog, products, SKU stock, fabrics, and size charts',
    ARRAY['MANAGE_INVENTORY']::"Permission"[],
    3,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid()::text,
    'CONTENT',
    'Biên tập nội dung',
    'Content editor',
    'Soạn và xuất bản bài viết tin tức, chuyên mục và câu hỏi thường gặp',
    'Write and publish articles, categories, and FAQs',
    ARRAY['MANAGE_CONTENT']::"Permission"[],
    4,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    gen_random_uuid()::text,
    'STORE_MANAGER',
    'Quản lý cửa hàng',
    'Store manager',
    'Điều hành đơn hàng, xưởng may, kho sản phẩm và xem báo cáo doanh thu',
    'Oversee orders, workshop, inventory, and view revenue reports',
    ARRAY['MANAGE_ORDERS', 'UPDATE_TAILORING', 'MANAGE_INVENTORY', 'VIEW_REPORTS']::"Permission"[],
    5,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("code") DO NOTHING;

-- Backfill permissionsUpdatedAt từ AuditLog phân quyền gần nhất của từng nhân viên (nếu có)
UPDATE "User" u
SET "permissionsUpdatedAt" = COALESCE(
  (
    SELECT MAX(a."createdAt")
    FROM "AuditLog" a
    WHERE a."targetType" = 'USER'
      AND a."targetId" = u."id"
      AND a."action" IN ('STAFF_PERMISSIONS_UPDATED', 'STAFF_CREATED')
  ),
  u."createdAt"
)
WHERE u."role" = 'STAFF'
  AND u."permissionsUpdatedAt" IS NULL;

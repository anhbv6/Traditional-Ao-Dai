-- AlterTable: chuyển enum ArticleCategory sang TEXT mã thường (guide, tips, ...) trước khi bỏ enum
ALTER TABLE "Article"
    ALTER COLUMN "category" DROP DEFAULT,
    ALTER COLUMN "category" TYPE TEXT USING LOWER("category"::text),
    ALTER COLUMN "category" SET DEFAULT 'guide';

-- DropEnum: giải phóng tên type ArticleCategory trong PostgreSQL
DROP TYPE "ArticleCategory";

-- CreateTable
CREATE TABLE "ArticleCategory" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArticleCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ArticleCategory_code_key" ON "ArticleCategory"("code");

-- CreateIndex
CREATE INDEX "ArticleCategory_order_idx" ON "ArticleCategory"("order");

-- Seed 5 chuyên mục mặc định (khớp storefront /news)
INSERT INTO "ArticleCategory" ("id", "code", "name", "nameEn", "order", "isSystem")
VALUES
    ('7f1c2a50-0000-4000-8000-000000000001', 'guide', 'Cẩm nang', 'Guide', 0, true),
    ('7f1c2a50-0000-4000-8000-000000000002', 'tips', 'Kinh nghiệm', 'Tips', 1, true),
    ('7f1c2a50-0000-4000-8000-000000000003', 'culture', 'Văn hóa', 'Culture', 2, true),
    ('7f1c2a50-0000-4000-8000-000000000004', 'trends', 'Xu hướng', 'Trends', 3, true),
    ('7f1c2a50-0000-4000-8000-000000000005', 'tailoring', 'May đo', 'Tailoring', 4, true)
ON CONFLICT ("code") DO NOTHING;

-- CreateEnum
CREATE TYPE "ArticleCategory" AS ENUM ('GUIDE', 'TIPS', 'CULTURE', 'TRENDS', 'TAILORING');

-- DropIndex
DROP INDEX "Article_isPublished_idx";

-- DropIndex
DROP INDEX "Article_slug_idx";

-- DropIndex
DROP INDEX "Faq_category_idx";

-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "category" "ArticleCategory" NOT NULL DEFAULT 'GUIDE',
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "publishedAt" TIMESTAMP(3);

-- Backfill ngày đăng cho các bài đã công bố trước migration
UPDATE "Article"
SET "publishedAt" = "createdAt"
WHERE "isPublished" = true AND "publishedAt" IS NULL;

-- CreateIndex
CREATE INDEX "Article_isPublished_publishedAt_idx" ON "Article"("isPublished", "publishedAt");

-- CreateIndex
CREATE INDEX "Article_isPublished_category_idx" ON "Article"("isPublished", "category");

-- CreateIndex
CREATE INDEX "Faq_category_order_idx" ON "Faq"("category", "order");

-- CreateIndex
CREATE INDEX "Faq_isActive_category_order_idx" ON "Faq"("isActive", "category", "order");

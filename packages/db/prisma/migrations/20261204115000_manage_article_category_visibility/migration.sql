BEGIN;

ALTER TABLE "ArticleCategory"
  DROP COLUMN "isSystem",
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Article"
  ALTER COLUMN "category" DROP DEFAULT,
  ALTER COLUMN "category" DROP NOT NULL;

-- Các mã cũ không còn chuyên mục được chuyển thành chưa phân loại.
UPDATE "Article" AS article
SET "category" = NULL
WHERE NOT EXISTS (
  SELECT 1 FROM "ArticleCategory" AS category
  WHERE category."code" = article."category"
);

ALTER TABLE "Article"
  ADD CONSTRAINT "Article_category_fkey" FOREIGN KEY ("category")
  REFERENCES "ArticleCategory"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;

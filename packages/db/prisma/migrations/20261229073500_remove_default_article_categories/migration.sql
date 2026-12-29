-- Bỏ 5 chuyên mục bài viết mặc định trước đây khi không còn bài viết nào sử dụng
DELETE FROM "ArticleCategory" AS category
WHERE category."code" IN ('guide', 'tips', 'culture', 'trends', 'tailoring')
  AND NOT EXISTS (
    SELECT 1 FROM "Article" AS article
    WHERE article."category" = category."code"
  );

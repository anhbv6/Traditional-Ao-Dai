-- Chuyển khổ vải (widthCm) và định mức (metersPerTop, metersPerPants) từ Material sang từng cây vải Fabric
-- để hỗ trợ cùng 1 chất liệu nhưng các cây vải có khổ khác nhau (VD: 120cm vs 150cm).

ALTER TABLE "Fabric"
  ADD COLUMN "widthCm" INTEGER,
  ADD COLUMN "metersPerTop" DECIMAL(5,2),
  ADD COLUMN "metersPerPants" DECIMAL(5,2);

-- Kế thừa dữ liệu hiện có từ Material sang các cây Fabric đang gắn trước khi xóa cột ở Material
UPDATE "Fabric" AS f
SET
  "widthCm" = m."widthCm",
  "metersPerTop" = m."metersPerTop",
  "metersPerPants" = m."metersPerPants"
FROM "Material" AS m
WHERE f."materialId" = m."id";

ALTER TABLE "Material"
  DROP COLUMN "widthCm",
  DROP COLUMN "metersPerTop",
  DROP COLUMN "metersPerPants";

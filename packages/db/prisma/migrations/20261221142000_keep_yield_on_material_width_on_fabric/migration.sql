-- Giữ định mức quần áo (metersPerTop, metersPerPants) trên Material; chỉ tách khổ vải (widthCm) sang từng cây Fabric.

ALTER TABLE "Material"
  ADD COLUMN "metersPerTop" DECIMAL(5,2),
  ADD COLUMN "metersPerPants" DECIMAL(5,2);

-- Khôi phục định mức về Material từ các cây Fabric hiện có (nếu có)
UPDATE "Material" AS m
SET
  "metersPerTop" = sub."metersPerTop",
  "metersPerPants" = sub."metersPerPants"
FROM (
  SELECT DISTINCT ON ("materialId")
    "materialId",
    "metersPerTop",
    "metersPerPants"
  FROM "Fabric"
  WHERE "metersPerTop" IS NOT NULL OR "metersPerPants" IS NOT NULL
  ORDER BY "materialId", "createdAt" ASC
) AS sub
WHERE m."id" = sub."materialId";

ALTER TABLE "Fabric"
  DROP COLUMN "metersPerTop",
  DROP COLUMN "metersPerPants";

-- Tách rạch ròi nghiệp vụ Material (hồ sơ chất liệu) và Fabric (chỉ quản lý số lượng cây vải trong kho).
-- Xóa các cây vải mồ côi chưa gắn chất liệu (nếu có) trước khi đặt materialId NOT NULL.
DELETE FROM "Fabric" WHERE "materialId" IS NULL;

-- Gỡ khóa ngoại và chỉ mục productId dư thừa (liên kết sản phẩm đã có ở Product.materialId)
ALTER TABLE "Fabric" DROP CONSTRAINT IF EXISTS "Fabric_productId_fkey";
DROP INDEX IF EXISTS "Fabric_productId_idx";

-- Chuyển khóa ngoại materialId sang RESTRICT (khớp nghiệp vụ không xóa chất liệu khi còn cây vải)
ALTER TABLE "Fabric" DROP CONSTRAINT IF EXISTS "Fabric_materialId_fkey";
ALTER TABLE "Fabric" ALTER COLUMN "materialId" SET NOT NULL;
ALTER TABLE "Fabric" ADD CONSTRAINT "Fabric_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Gỡ các cột mô tả trùng lặp với Material / AttributeValue
ALTER TABLE "Fabric"
  DROP COLUMN IF EXISTS "name",
  DROP COLUMN IF EXISTS "nameEn",
  DROP COLUMN IF EXISTS "color",
  DROP COLUMN IF EXISTS "productId",
  DROP COLUMN IF EXISTS "widthCm",
  DROP COLUMN IF EXISTS "metersPerTop",
  DROP COLUMN IF EXISTS "image";

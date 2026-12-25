-- Mở rộng cấu hình nhóm thuộc tính và gỡ khóa hệ thống cho các nhóm đặc tính thiết kế (chỉ giữ COLOR, SIZE cố định)
ALTER TABLE "AttributeGroup"
  ADD COLUMN "icon" TEXT,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "applicableGroups" "ProductGroup"[] NOT NULL DEFAULT ARRAY[]::"ProductGroup"[],
  ADD COLUMN "showInFilter" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "allowMultiple" BOOLEAN NOT NULL DEFAULT true;

-- Chỉ 2 nhóm biến thể SKU (COLOR, SIZE) giữ isSystem = true; mọi nhóm đặc tính thiết kế khác cho phép sửa / ẩn / xóa khi trống
UPDATE "AttributeGroup"
SET "isSystem" = false
WHERE "code" NOT IN ('COLOR', 'SIZE');

-- Gán phạm vi mặc định hợp lý cho 3 nhóm đặc thù áo dài nếu đã tồn tại (admin có thể đổi lại bất kỳ lúc nào)
UPDATE "AttributeGroup"
SET "applicableGroups" = ARRAY['AO_DAI']::"ProductGroup"[],
    "allowMultiple" = false
WHERE "code" IN ('NECKLINE', 'SLEEVE', 'FLAP_LENGTH');

-- AlterTable: cho phép cấu hình danh sách thông số cơ thể khách cần gửi khi đặt may đo theo từng sản phẩm
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "customMeasurementKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

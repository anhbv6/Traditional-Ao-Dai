-- Neon có thể đã được thêm cột này thủ công.
ALTER TABLE "Material" ADD COLUMN IF NOT EXISTS "colorIds" TEXT[];

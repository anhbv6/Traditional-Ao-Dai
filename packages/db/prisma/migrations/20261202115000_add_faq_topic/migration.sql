-- CreateTable
CREATE TABLE "FaqTopic" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FaqTopic_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FaqTopic_code_key" ON "FaqTopic"("code");

-- CreateIndex
CREATE INDEX "FaqTopic_order_idx" ON "FaqTopic"("order");

-- Seed 4 chủ đề mặc định của trang FAQs
INSERT INTO "FaqTopic" ("id", "code", "name", "nameEn", "order", "isSystem")
VALUES
    ('7f1c2a40-0000-4000-8000-000000000001', 'sizing', 'Số đo & size', 'Sizing & measurements', 0, true),
    ('7f1c2a40-0000-4000-8000-000000000002', 'shipping', 'Giao hàng', 'Shipping', 1, true),
    ('7f1c2a40-0000-4000-8000-000000000003', 'materials', 'Chất liệu & bảo quản', 'Fabrics & care', 2, true),
    ('7f1c2a40-0000-4000-8000-000000000004', 'refunds', 'Đổi trả & hoàn tiền', 'Returns & refunds', 3, true)
ON CONFLICT ("code") DO NOTHING;

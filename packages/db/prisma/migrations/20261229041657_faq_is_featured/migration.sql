-- AlterTable
ALTER TABLE "Faq" ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Faq_isActive_isFeatured_order_idx" ON "Faq"("isActive", "isFeatured", "order");

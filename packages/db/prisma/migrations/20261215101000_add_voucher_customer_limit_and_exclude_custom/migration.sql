-- AlterTable
ALTER TABLE "Voucher"
ADD COLUMN "perCustomerLimit" INTEGER,
ADD COLUMN "excludeCustom" BOOLEAN NOT NULL DEFAULT false;

-- CheckConstraint
ALTER TABLE "Voucher"
ADD CONSTRAINT "Voucher_perCustomerLimit_positive" CHECK ("perCustomerLimit" IS NULL OR "perCustomerLimit" > 0);

-- CreateIndex
CREATE INDEX "Voucher_isActive_startDate_endDate_idx" ON "Voucher"("isActive", "startDate", "endDate");
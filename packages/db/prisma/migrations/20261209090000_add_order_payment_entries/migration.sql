BEGIN;

-- CreateEnum
CREATE TYPE "OrderPaymentEntryKind" AS ENUM ('RECEIPT', 'REFUND');

-- AlterTable
ALTER TABLE "Order"
ADD COLUMN "stockReserved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "stockReleasedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "OrderPaymentEntry" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" "OrderPaymentEntryKind" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "source" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "note" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderPaymentEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderPaymentEntry_orderId_createdAt_idx" ON "OrderPaymentEntry"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "OrderPaymentEntry_recordedById_idx" ON "OrderPaymentEntry"("recordedById");

-- CreateIndex
CREATE UNIQUE INDEX "OrderPaymentEntry_source_reference_key" ON "OrderPaymentEntry"("source", "reference");

-- AddForeignKey
ALTER TABLE "OrderPaymentEntry" ADD CONSTRAINT "OrderPaymentEntry_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderPaymentEntry" ADD CONSTRAINT "OrderPaymentEntry_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Preserve historical balances as opening entries without inventing transaction details.
INSERT INTO "OrderPaymentEntry" ("id", "orderId", "kind", "amount", "source", "reference")
SELECT 'opening:' || "id", "id", 'RECEIPT', "paidAmount", 'OPENING_BALANCE', "id"
FROM "Order"
WHERE "paidAmount" > 0;

ALTER TABLE "OrderPaymentEntry" ADD CONSTRAINT "OrderPaymentEntry_positive_amount" CHECK ("amount" > 0);

COMMIT;

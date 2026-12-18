ALTER TABLE "Order" ADD COLUMN "reservationExpiresAt" TIMESTAMP(3);
CREATE INDEX "Order_orderStatus_reservationExpiresAt_idx" ON "Order"("orderStatus", "reservationExpiresAt");

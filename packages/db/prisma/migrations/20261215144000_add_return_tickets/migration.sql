-- CreateEnum
CREATE TYPE "AfterSalesService" AS ENUM ('ALTERATION', 'EXCHANGE', 'RETURN', 'WARRANTY');

-- CreateEnum
CREATE TYPE "HandoverMethod" AS ENUM ('STORE', 'POST');

-- CreateEnum
CREATE TYPE "ReturnTicketStatus" AS ENUM ('NEW', 'ACCEPTED', 'RECEIVED', 'READY', 'DONE', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReturnTicketEventKind" AS ENUM ('SUBMITTED', 'ACCEPTED', 'REJECTED', 'RECEIVED', 'READY', 'REFUND_REQUESTED', 'DONE', 'NOTE');

-- CreateTable
CREATE TABLE "ReturnTicket" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "service" "AfterSalesService" NOT NULL,
    "reason" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ReturnTicketStatus" NOT NULL DEFAULT 'NEW',
    "orderId" TEXT,
    "orderItemId" TEXT,
    "orderCode" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "variantName" TEXT,
    "image" TEXT,
    "isCustomFit" BOOLEAN NOT NULL DEFAULT false,
    "itemPrice" DECIMAL(12,2) NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "handover" "HandoverMethod" NOT NULL DEFAULT 'STORE',
    "trackingCode" TEXT,
    "appointmentAt" TIMESTAMP(3),
    "fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "photoCount" INTEGER NOT NULL DEFAULT 0,
    "deliveredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReturnTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReturnTicketEvent" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "kind" "ReturnTicketEventKind" NOT NULL,
    "note" TEXT,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReturnTicketEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReturnTicket_code_key" ON "ReturnTicket"("code");
CREATE INDEX "ReturnTicket_status_createdAt_idx" ON "ReturnTicket"("status", "createdAt");
CREATE INDEX "ReturnTicket_orderId_idx" ON "ReturnTicket"("orderId");
CREATE INDEX "ReturnTicket_orderCode_idx" ON "ReturnTicket"("orderCode");
CREATE INDEX "ReturnTicketEvent_ticketId_createdAt_idx" ON "ReturnTicketEvent"("ticketId", "createdAt");

-- AddForeignKey
ALTER TABLE "ReturnTicket" ADD CONSTRAINT "ReturnTicket_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReturnTicket" ADD CONSTRAINT "ReturnTicket_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReturnTicketEvent" ADD CONSTRAINT "ReturnTicketEvent_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "ReturnTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReturnTicketEvent" ADD CONSTRAINT "ReturnTicketEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- CreateEnum
CREATE TYPE "SaleDiscountType" AS ENUM ('PERCENTAGE', 'FIXED_AMOUNT', 'FIXED_PRICE');

-- CreateEnum
CREATE TYPE "SaleScope" AS ENUM ('ALL', 'COLLECTIONS', 'CATEGORIES', 'PRODUCTS');

-- CreateEnum
CREATE TYPE "SaleEventStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED');

-- CreateTable
CREATE TABLE "SaleEvent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "badge" TEXT NOT NULL,
    "badgeEn" TEXT,
    "description" TEXT,
    "descriptionEn" TEXT,
    "status" "SaleEventStatus" NOT NULL DEFAULT 'DRAFT',
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "endedEarlyAt" TIMESTAMP(3),
    "discountType" "SaleDiscountType" NOT NULL DEFAULT 'PERCENTAGE',
    "value" DECIMAL(12,2) NOT NULL,
    "scope" "SaleScope" NOT NULL DEFAULT 'COLLECTIONS',
    "scopeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "excludeCustom" BOOLEAN NOT NULL DEFAULT true,
    "excludedProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "perCustomerLimit" INTEGER,
    "stackWithCoupon" BOOLEAN NOT NULL DEFAULT false,
    "showCountdown" BOOLEAN NOT NULL DEFAULT true,
    "featuredOnHome" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SaleEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleEventProduct" (
    "id" TEXT NOT NULL,
    "saleEventId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "overridePrice" DECIMAL(12,2),
    "quota" INTEGER,
    "sold" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SaleEventProduct_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "OrderItem"
ADD COLUMN "originalUnitPrice" DECIMAL(12,2),
ADD COLUMN "saleEventId" TEXT;

-- CreateIndex
CREATE INDEX "SaleEvent_status_startAt_endAt_idx" ON "SaleEvent"("status", "startAt", "endAt");
CREATE INDEX "SaleEvent_createdById_idx" ON "SaleEvent"("createdById");
CREATE UNIQUE INDEX "SaleEventProduct_saleEventId_productId_key" ON "SaleEventProduct"("saleEventId", "productId");
CREATE INDEX "SaleEventProduct_productId_idx" ON "SaleEventProduct"("productId");
CREATE INDEX "OrderItem_saleEventId_idx" ON "OrderItem"("saleEventId");

-- AddForeignKey
ALTER TABLE "SaleEvent" ADD CONSTRAINT "SaleEvent_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SaleEventProduct" ADD CONSTRAINT "SaleEventProduct_saleEventId_fkey" FOREIGN KEY ("saleEventId") REFERENCES "SaleEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SaleEventProduct" ADD CONSTRAINT "SaleEventProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_saleEventId_fkey" FOREIGN KEY ("saleEventId") REFERENCES "SaleEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
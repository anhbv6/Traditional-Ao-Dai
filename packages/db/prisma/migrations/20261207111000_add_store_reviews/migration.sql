-- CreateEnum
CREATE TYPE "StoreReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN', 'REJECTED');

-- CreateEnum
CREATE TYPE "StoreReviewSource" AS ENUM ('CUSTOMER', 'ADMIN_CURATED');

-- CreateTable
CREATE TABLE "StoreReview" (
    "id" TEXT NOT NULL,
    "source" "StoreReviewSource" NOT NULL DEFAULT 'CUSTOMER',
    "status" "StoreReviewStatus" NOT NULL DEFAULT 'PENDING',
    "userId" TEXT,
    "orderId" TEXT,
    "isVerifiedPurchase" BOOLEAN NOT NULL DEFAULT false,
    "authorName" TEXT NOT NULL,
    "authorRole" TEXT,
    "authorRoleEn" TEXT,
    "authorEmail" TEXT,
    "rating" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "contentEn" TEXT,
    "photoUrl" TEXT,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "featuredOrder" INTEGER NOT NULL DEFAULT 0,
    "reply" TEXT,
    "repliedById" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "moderatedById" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "moderationNote" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreReview_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StoreReview_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5)
);

-- CreateIndex
CREATE INDEX "StoreReview_status_deletedAt_createdAt_idx" ON "StoreReview"("status", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "StoreReview_status_isFeatured_featuredOrder_deletedAt_idx" ON "StoreReview"("status", "isFeatured", "featuredOrder", "deletedAt");

-- CreateIndex
CREATE INDEX "StoreReview_userId_idx" ON "StoreReview"("userId");

-- CreateIndex
CREATE INDEX "StoreReview_orderId_idx" ON "StoreReview"("orderId");

-- CreateIndex
CREATE INDEX "StoreReview_createdById_idx" ON "StoreReview"("createdById");

-- CreateIndex
CREATE INDEX "StoreReview_moderatedById_idx" ON "StoreReview"("moderatedById");

-- CreateIndex
CREATE INDEX "StoreReview_repliedById_idx" ON "StoreReview"("repliedById");

-- CreateIndex
CREATE INDEX "StoreReview_deletedById_idx" ON "StoreReview"("deletedById");

-- AddForeignKey
ALTER TABLE "StoreReview" ADD CONSTRAINT "StoreReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreReview" ADD CONSTRAINT "StoreReview_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreReview" ADD CONSTRAINT "StoreReview_repliedById_fkey" FOREIGN KEY ("repliedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreReview" ADD CONSTRAINT "StoreReview_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreReview" ADD CONSTRAINT "StoreReview_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreReview" ADD CONSTRAINT "StoreReview_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

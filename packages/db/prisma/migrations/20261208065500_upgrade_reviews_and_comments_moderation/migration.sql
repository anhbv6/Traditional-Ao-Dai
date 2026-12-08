-- CreateEnum
CREATE TYPE "HelpfulVote" AS ENUM ('LIKE', 'DISLIKE');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN', 'REJECTED');

-- Recreate ArticleCommentStatus an toàn trong cùng transaction PostgreSQL
CREATE TYPE "ArticleCommentStatus_new" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN', 'REJECTED');
ALTER TABLE "ArticleComment" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "ArticleComment" ALTER COLUMN "status" TYPE "ArticleCommentStatus_new" USING ("status"::text::"ArticleCommentStatus_new");
ALTER TYPE "ArticleCommentStatus" RENAME TO "ArticleCommentStatus_old";
ALTER TYPE "ArticleCommentStatus_new" RENAME TO "ArticleCommentStatus";
DROP TYPE "ArticleCommentStatus_old";

-- DropIndex
DROP INDEX "ArticleComment_articleId_status_createdAt_idx";

-- DropIndex
DROP INDEX "Review_productId_idx";

-- AlterTable
ALTER TABLE "ArticleComment" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedById" TEXT,
ADD COLUMN     "dislikeCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ipAddress" TEXT,
ADD COLUMN     "moderationNote" TEXT,
ADD COLUMN     "replyToCommentId" TEXT,
ADD COLUMN     "replyToUserId" TEXT,
ADD COLUMN     "userAgent" TEXT,
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "ArticleCommentLike" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "vote" "HelpfulVote" NOT NULL DEFAULT 'LIKE';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ratingSum" INTEGER NOT NULL DEFAULT 0;

-- AlterTable: bổ sung cột mới trước, chuyển dữ liệu isApproved -> status rồi mới xóa cột cũ
ALTER TABLE "Review"
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedById" TEXT,
ADD COLUMN     "dislikeCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ipAddress" TEXT,
ADD COLUMN     "isCustomFit" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isVerifiedPurchase" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "likeCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "moderatedAt" TIMESTAMP(3),
ADD COLUMN     "moderatedById" TEXT,
ADD COLUMN     "moderationNote" TEXT,
ADD COLUMN     "orderId" TEXT,
ADD COLUMN     "orderItemId" TEXT,
ADD COLUMN     "repliedById" TEXT,
ADD COLUMN     "replyCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "title" TEXT,
ADD COLUMN     "userAgent" TEXT,
ADD COLUMN     "variantLabel" TEXT;

UPDATE "Review"
SET "status" = CASE WHEN "isApproved" THEN 'APPROVED'::"ReviewStatus" ELSE 'HIDDEN'::"ReviewStatus" END;

ALTER TABLE "Review"
DROP COLUMN "isApproved",
DROP COLUMN "reply",
ADD CONSTRAINT "Review_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5);

UPDATE "Product" p
SET
  "ratingSum" = COALESCE(agg."ratingSum", 0),
  "ratingCount" = COALESCE(agg."ratingCount", 0)
FROM (
  SELECT "productId", SUM("rating")::INTEGER AS "ratingSum", COUNT(*)::INTEGER AS "ratingCount"
  FROM "Review"
  WHERE "status" = 'APPROVED' AND "deletedAt" IS NULL
  GROUP BY "productId"
) agg
WHERE p."id" = agg."productId";

-- AlterTable
ALTER TABLE "ReviewMedia" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ReviewVote" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vote" "HelpfulVote" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewReply" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isShopReply" BOOLEAN NOT NULL DEFAULT false,
    "replyToUserId" TEXT,
    "replyToReplyId" TEXT,
    "content" TEXT NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "dislikeCount" INTEGER NOT NULL DEFAULT 0,
    "moderatedById" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "moderationNote" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewReply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewReplyVote" (
    "id" TEXT NOT NULL,
    "replyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vote" "HelpfulVote" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewReplyVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReviewVote_userId_idx" ON "ReviewVote"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReviewVote_reviewId_userId_key" ON "ReviewVote"("reviewId", "userId");

-- CreateIndex
CREATE INDEX "ReviewReply_reviewId_status_deletedAt_createdAt_idx" ON "ReviewReply"("reviewId", "status", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "ReviewReply_status_deletedAt_createdAt_idx" ON "ReviewReply"("status", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "ReviewReply_userId_idx" ON "ReviewReply"("userId");

-- CreateIndex
CREATE INDEX "ReviewReply_replyToUserId_idx" ON "ReviewReply"("replyToUserId");

-- CreateIndex
CREATE INDEX "ReviewReply_replyToReplyId_idx" ON "ReviewReply"("replyToReplyId");

-- CreateIndex
CREATE INDEX "ReviewReply_moderatedById_idx" ON "ReviewReply"("moderatedById");

-- CreateIndex
CREATE INDEX "ReviewReply_deletedById_idx" ON "ReviewReply"("deletedById");

-- CreateIndex
CREATE INDEX "ReviewReplyVote_userId_idx" ON "ReviewReplyVote"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReviewReplyVote_replyId_userId_key" ON "ReviewReplyVote"("replyId", "userId");

-- CreateIndex
CREATE INDEX "ArticleComment_articleId_status_deletedAt_createdAt_idx" ON "ArticleComment"("articleId", "status", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "ArticleComment_status_deletedAt_createdAt_idx" ON "ArticleComment"("status", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "ArticleComment_replyToUserId_idx" ON "ArticleComment"("replyToUserId");

-- CreateIndex
CREATE INDEX "ArticleComment_deletedById_idx" ON "ArticleComment"("deletedById");

-- CreateIndex
CREATE UNIQUE INDEX "Review_orderItemId_key" ON "Review"("orderItemId");

-- CreateIndex
CREATE INDEX "Review_productId_status_deletedAt_createdAt_idx" ON "Review"("productId", "status", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "Review_status_deletedAt_createdAt_idx" ON "Review"("status", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "Review_orderId_idx" ON "Review"("orderId");

-- CreateIndex
CREATE INDEX "Review_repliedById_idx" ON "Review"("repliedById");

-- CreateIndex
CREATE INDEX "Review_moderatedById_idx" ON "Review"("moderatedById");

-- CreateIndex
CREATE INDEX "Review_deletedById_idx" ON "Review"("deletedById");

-- CreateIndex
CREATE INDEX "ReviewMedia_reviewId_position_idx" ON "ReviewMedia"("reviewId", "position");

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_repliedById_fkey" FOREIGN KEY ("repliedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewVote" ADD CONSTRAINT "ReviewVote_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewVote" ADD CONSTRAINT "ReviewVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReply" ADD CONSTRAINT "ReviewReply_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReply" ADD CONSTRAINT "ReviewReply_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReply" ADD CONSTRAINT "ReviewReply_replyToUserId_fkey" FOREIGN KEY ("replyToUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReply" ADD CONSTRAINT "ReviewReply_replyToReplyId_fkey" FOREIGN KEY ("replyToReplyId") REFERENCES "ReviewReply"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReply" ADD CONSTRAINT "ReviewReply_moderatedById_fkey" FOREIGN KEY ("moderatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReply" ADD CONSTRAINT "ReviewReply_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReplyVote" ADD CONSTRAINT "ReviewReplyVote_replyId_fkey" FOREIGN KEY ("replyId") REFERENCES "ReviewReply"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewReplyVote" ADD CONSTRAINT "ReviewReplyVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleComment" ADD CONSTRAINT "ArticleComment_replyToUserId_fkey" FOREIGN KEY ("replyToUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleComment" ADD CONSTRAINT "ArticleComment_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

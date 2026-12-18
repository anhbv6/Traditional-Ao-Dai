ALTER TABLE "ApprovalRequest" ADD COLUMN "executedAt" TIMESTAMP(3);
UPDATE "ApprovalRequest" SET "executedAt" = COALESCE("reviewedAt", "updatedAt") WHERE "status" = 'APPROVED';

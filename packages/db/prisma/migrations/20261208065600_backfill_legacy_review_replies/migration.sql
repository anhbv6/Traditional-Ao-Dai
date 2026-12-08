BEGIN;

-- Legacy shop replies have no recorded author.
ALTER TABLE "ReviewReply" ALTER COLUMN "userId" DROP NOT NULL;

INSERT INTO "ReviewReply" (
    "id", "reviewId", "isShopReply", "content", "status", "createdAt", "updatedAt"
)
SELECT gen_random_uuid()::text, legacy."reviewId", true, legacy."content", 'APPROVED',
       legacy."repliedAt", legacy."repliedAt"
FROM "LegacyReviewReply" legacy
JOIN "Review" review ON review."id" = legacy."reviewId";

UPDATE "Review" review
SET "replyCount" = (
    SELECT COUNT(*)::integer
    FROM "ReviewReply" reply
    WHERE reply."reviewId" = review."id"
      AND reply."status" = 'APPROVED'
      AND reply."deletedAt" IS NULL
)
WHERE EXISTS (
    SELECT 1 FROM "LegacyReviewReply" legacy WHERE legacy."reviewId" = review."id"
);

DROP TABLE "LegacyReviewReply";

COMMIT;

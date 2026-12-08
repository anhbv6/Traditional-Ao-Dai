BEGIN;

CREATE TABLE "LegacyReviewReply" (
    "reviewId" TEXT PRIMARY KEY,
    "content" TEXT NOT NULL,
    "repliedAt" TIMESTAMP(3) NOT NULL
);

-- The moderation migration may already have dropped the old column.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'Review'
          AND column_name = 'reply'
    ) THEN
        INSERT INTO "LegacyReviewReply" ("reviewId", "content", "repliedAt")
        SELECT "id", "reply", COALESCE("repliedAt", "updatedAt")
        FROM "Review"
        WHERE "reply" IS NOT NULL;
    END IF;
END
$$;

COMMIT;

ALTER TABLE "OrderItem" ADD COLUMN "materialSnapshot" JSONB,
ADD COLUMN "leadTimeDays" INTEGER,
ADD COLUMN "bespokeConfig" JSONB;

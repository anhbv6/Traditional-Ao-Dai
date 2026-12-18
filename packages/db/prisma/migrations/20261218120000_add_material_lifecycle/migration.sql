CREATE TYPE "MaterialStatus" AS ENUM ('DRAFT', 'READY', 'PUBLISHED', 'PAUSED', 'DISCONTINUED');

ALTER TABLE "Material" ADD COLUMN "status" "MaterialStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "Material" ALTER COLUMN "isActive" SET DEFAULT false;

-- Classify existing records by actual completeness while preserving inactive intent.
WITH readiness AS (
  SELECT m.id,
    m."widthCm" BETWEEN 30 AND 400
      AND (m."metersPerTop" BETWEEN 0.1 AND 20 OR m."metersPerPants" BETWEEN 0.1 AND 20)
      AND COALESCE(c.valid, false) AS ready,
    btrim(COALESCE(m."nameEn", '')) <> ''
      AND btrim(COALESCE(m."description", '')) <> ''
      AND btrim(COALESCE(m."descriptionEn", '')) <> ''
      AND EXISTS (SELECT 1 FROM unnest(m."closeupImages") AS image(url) WHERE btrim(image.url) <> '')
      AND (m."careCodes" && ARRAY['HAND_WASH','MACHINE_GENTLE','COLD_WATER','NO_BLEACH','NO_WRING','DRY_SHADE','IRON_LOW','STEAM','DRY_CLEAN','STORE_HANGING']::text[]
           OR (btrim(COALESCE(m."careNote", '')) <> '' AND btrim(COALESCE(m."careNoteEn", '')) <> '')) AS public_ready
  FROM "Material" m
  CROSS JOIN LATERAL (
    SELECT count(*) > 0
      AND count(*) = count(DISTINCT item->>'fiber')
      AND bool_and(COALESCE(item->>'fiber' IN ('SILK','COTTON','LINEN','HEMP','BAMBOO','VISCOSE','POLYESTER','SPANDEX','NYLON','WOOL','OTHER'), false))
      AND bool_and(CASE WHEN jsonb_typeof(item->'percent') = 'number' THEN (item->>'percent')::numeric BETWEEN 1 AND 100 AND trunc((item->>'percent')::numeric) = (item->>'percent')::numeric ELSE false END)
      AND sum(CASE WHEN jsonb_typeof(item->'percent') = 'number' THEN (item->>'percent')::numeric ELSE 0 END) = 100 AS valid
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(m.composition) = 'array' THEN m.composition ELSE '[]'::jsonb END) AS component(item)
  ) c
)
UPDATE "Material" m SET "status" = CASE
  WHEN NOT m."isActive" THEN 'PAUSED'::"MaterialStatus"
  WHEN r.ready AND r.public_ready THEN 'PUBLISHED'::"MaterialStatus"
  WHEN r.ready THEN 'READY'::"MaterialStatus"
  ELSE 'DRAFT'::"MaterialStatus"
END
FROM readiness r WHERE r.id = m.id;

UPDATE "Material" SET "isActive" = "status" IN ('READY', 'PUBLISHED');
CREATE INDEX "Material_status_position_idx" ON "Material"("status", "position");

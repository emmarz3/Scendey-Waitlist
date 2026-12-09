-- Give every existing signup a stable registration number in original signup order.
ALTER TABLE "WaitlistEntry" ADD COLUMN "queueNumber" INTEGER;

WITH numbered AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "id" ASC)::INTEGER AS "number"
  FROM "WaitlistEntry"
)
UPDATE "WaitlistEntry" AS entry
SET "queueNumber" = numbered."number"
FROM numbered
WHERE entry."id" = numbered."id";

ALTER TABLE "WaitlistEntry" ALTER COLUMN "queueNumber" SET NOT NULL;
CREATE UNIQUE INDEX "WaitlistEntry_queueNumber_key" ON "WaitlistEntry"("queueNumber");

-- This singleton row allocates the next number atomically inside the signup transaction.
CREATE TABLE "WaitlistSequence" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "lastNumber" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WaitlistSequence_pkey" PRIMARY KEY ("id")
);

INSERT INTO "WaitlistSequence" ("id", "lastNumber", "updatedAt")
SELECT 1, COALESCE(MAX("queueNumber"), 0), CURRENT_TIMESTAMP
FROM "WaitlistEntry";

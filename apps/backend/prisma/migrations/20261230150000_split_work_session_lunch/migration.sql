-- The lunch break is derived from the gap between two sessions again: split the
-- sessions that store one, so that the break is not counted as work.

-- Back from lunch: the morning becomes its own session and the existing one keeps
-- the afternoon, with its end, its cancellation and its id when it is still open.
INSERT INTO "work_session" ("id", "userId", "workScheduleId", "startedAt", "endedAt", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "userId", "workScheduleId", "startedAt", "lunchAt", "createdAt", "updatedAt"
FROM "work_session"
WHERE "lunchAt" IS NOT NULL AND "backToWorkAt" IS NOT NULL;

UPDATE "work_session"
SET "startedAt" = "backToWorkAt"
WHERE "lunchAt" IS NOT NULL AND "backToWorkAt" IS NOT NULL;

-- No return from lunch: the start of the break was the departure.
UPDATE "work_session"
SET "endedAt" = "lunchAt", "cancelledAt" = NULL
WHERE "lunchAt" IS NOT NULL AND "backToWorkAt" IS NULL;

ALTER TABLE "work_session" DROP COLUMN "lunchAt",
DROP COLUMN "backToWorkAt";

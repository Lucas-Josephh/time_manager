CREATE TYPE "TimeSlotType" AS ENUM ('WORK', 'LUNCH', 'BREAK');

-- Every existing slot is a period of work.
ALTER TABLE "time_slot" ADD COLUMN "type" "TimeSlotType" NOT NULL DEFAULT 'WORK';

-- The lunch was the gap between two slots: it becomes a slot of its own. If a
-- day has several gaps, the longest one is the lunch.
INSERT INTO "time_slot" ("id", "scheduleDayId", "type", "startTime", "endTime")
SELECT DISTINCT ON ("scheduleDayId")
    gen_random_uuid()::text, "scheduleDayId", 'LUNCH', "endTime", "nextStart"
FROM (
    SELECT "scheduleDayId", "endTime",
        LEAD("startTime") OVER (
            PARTITION BY "scheduleDayId" ORDER BY "startTime"::time
        ) AS "nextStart"
    FROM "time_slot"
) AS "slots"
WHERE "nextStart"::time > "endTime"::time
ORDER BY "scheduleDayId", "nextStart"::time - "endTime"::time DESC;

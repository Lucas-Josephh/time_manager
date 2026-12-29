-- globalInDay is the running total of the day: midnight of the session's day in
-- its schedule time zone, plus the time worked up to the end of that session.
-- Existing sessions received the migration time, so rebuild them.
WITH totals AS (
    SELECT
        w."id",
        w."startedAt",
        s."timezone",
        sum(coalesce(w."endedAt", w."startedAt") - w."startedAt") OVER (
            PARTITION BY w."userId", (w."startedAt" AT TIME ZONE s."timezone")::date
            ORDER BY w."startedAt", w."id"
        ) AS worked
    FROM "work_session" w
    JOIN "work_schedule" s ON s."id" = w."workScheduleId"
)
UPDATE "work_session" w
SET "globalInDay" = (date_trunc('day', t."startedAt" AT TIME ZONE t."timezone") AT TIME ZONE t."timezone") + t.worked
FROM totals t
WHERE t."id" = w."id";

ALTER TABLE "work_schedule" ADD COLUMN "archivedAt" TIMESTAMPTZ(3);

ALTER TABLE "schedule_day" DROP CONSTRAINT "schedule_day_workScheduleId_fkey",
    ADD CONSTRAINT "schedule_day_workScheduleId_fkey"
    FOREIGN KEY ("workScheduleId") REFERENCES "work_schedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "time_slot" DROP CONSTRAINT "time_slot_scheduleDayId_fkey",
    ADD CONSTRAINT "time_slot_scheduleDayId_fkey"
    FOREIGN KEY ("scheduleDayId") REFERENCES "schedule_day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

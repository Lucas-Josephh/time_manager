-- AlterTable: a session is a day of work; the lunch break stays null until it is clocked.
ALTER TABLE "work_session" ADD COLUMN "lunchAt" TIMESTAMP(3),
ADD COLUMN "backToWorkAt" TIMESTAMP(3);

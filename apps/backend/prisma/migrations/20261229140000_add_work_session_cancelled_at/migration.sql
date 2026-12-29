-- AlterTable: set when a session is discarded because its clock-out was forgotten.
ALTER TABLE "work_session" ADD COLUMN "cancelledAt" TIMESTAMP(3);

-- A cancelled session has no end, but no longer prevents a new clock-in.
DROP INDEX "work_session_one_open_per_user_idx";
CREATE UNIQUE INDEX "work_session_one_open_per_user_idx" ON "work_session"("userId") WHERE ("endedAt" IS NULL AND "cancelledAt" IS NULL);

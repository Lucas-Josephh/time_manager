-- Both only duplicated data that is derived from "work_session".

-- DropTable
DROP TABLE "daily_entries";

-- AlterTable
ALTER TABLE "work_session" DROP COLUMN "globalInDay";

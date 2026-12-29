-- AlterTable: a time stays null until it has been clocked.
ALTER TABLE "daily_entries" ALTER COLUMN "start_first" DROP NOT NULL,
ALTER COLUMN "lunch_first" DROP NOT NULL,
ALTER COLUMN "back_first" DROP NOT NULL,
ALTER COLUMN "end_first" DROP NOT NULL;

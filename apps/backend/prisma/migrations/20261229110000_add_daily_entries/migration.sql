-- CreateTable
CREATE TABLE "daily_entries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "start_first" TIMESTAMP(3) NOT NULL,
    "lunch_first" TIMESTAMP(3) NOT NULL,
    "back_first" TIMESTAMP(3) NOT NULL,
    "end_first" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "daily_entries_userId_idx" ON "daily_entries"("userId");

-- AddForeignKey
ALTER TABLE "daily_entries" ADD CONSTRAINT "daily_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

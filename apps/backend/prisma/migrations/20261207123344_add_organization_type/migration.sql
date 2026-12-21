-- CreateEnum
CREATE TYPE "OrganizationType" AS ENUM ('department', 'organization');

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "type" "OrganizationType" NOT NULL DEFAULT 'organization';

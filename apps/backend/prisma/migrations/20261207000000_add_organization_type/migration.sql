CREATE TYPE "OrganizationType" AS ENUM ('department', 'organisation');

ALTER TABLE "organization"
ADD COLUMN "type" "OrganizationType" NOT NULL DEFAULT 'organisation';

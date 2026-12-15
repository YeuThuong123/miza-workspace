-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "link" TEXT,
ADD COLUMN     "requestedRoomId" TEXT,
ADD COLUMN     "sourceId" TEXT,
ADD COLUMN     "state" TEXT NOT NULL DEFAULT 'SCHEDULED',
ADD COLUMN     "urgentReason" TEXT;

-- AlterTable
ALTER TABLE "Invitation" ADD COLUMN     "blocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "required" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "live_proposal" ON "Event" ("sourceId") WHERE "deletedAt" IS NULL;

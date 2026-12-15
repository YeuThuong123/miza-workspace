BEGIN;
-- AlterEnum
ALTER TYPE "Kind" ADD VALUE 'HOLD';

-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "location" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "siteId" TEXT NOT NULL DEFAULT 'hq';

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "completed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "organization" TEXT,
ADD COLUMN     "proposal" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Companion" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "personId" TEXT,
    "name" TEXT NOT NULL,

    CONSTRAINT "Companion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Companion_eventId_idx" ON "Companion"("eventId");

-- CreateIndex
CREATE INDEX "Event_ownerId_start_idx" ON "Event"("ownerId", "start");

-- AddForeignKey
ALTER TABLE "Room" ADD CONSTRAINT "Room_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Companion" ADD CONSTRAINT "Companion_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Companion" ADD CONSTRAINT "Companion_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;


UPDATE "Room" SET location='Tòa A · Tầng 3' WHERE id='A';
UPDATE "Room" SET location='Tòa B · Tầng 2' WHERE id='B';
CREATE UNIQUE INDEX room_site_name ON "Room" ("siteId",lower(trim(name)));
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Event" ADD CONSTRAINT room_no_overlap EXCLUDE USING gist
 ("roomId" WITH =, tstzrange(start, "end", '[)') WITH &&)
 WHERE ("roomId" IS NOT NULL AND "deletedAt" IS NULL);
COMMIT;

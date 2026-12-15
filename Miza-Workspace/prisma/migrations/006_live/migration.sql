-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "meetLink" TEXT;

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "finalizedAt" TIMESTAMPTZ(3),
ADD COLUMN     "finalizedBy" TEXT,
ADD COLUMN     "hostId" TEXT;

-- AlterTable
ALTER TABLE "Invitation" ADD COLUMN     "addedAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "Attendance" (
    "eventId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "present" BOOLEAN NOT NULL,
    "markedAt" TIMESTAMPTZ(3) NOT NULL,
    "markedBy" TEXT NOT NULL,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("eventId","personId")
);

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


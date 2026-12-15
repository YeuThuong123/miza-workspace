BEGIN;
-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "decision" TEXT,
ADD COLUMN     "escalated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "occurred" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priority" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "route" TEXT;

-- CreateTable
CREATE TABLE "Notice" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttempt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "error" TEXT,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "Notice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "related" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notice_status_nextAttempt_idx" ON "Notice"("status", "nextAttempt");

-- CreateIndex
CREATE INDEX "Notice_personId_createdAt_idx" ON "Notice"("personId", "createdAt");

-- CreateIndex
CREATE INDEX "Notice_eventId_idx" ON "Notice"("eventId");

-- CreateIndex
CREATE INDEX "Review_eventId_at_idx" ON "Review"("eventId", "at");

-- AddForeignKey
ALTER TABLE "Notice" ADD CONSTRAINT "Notice_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notice" ADD CONSTRAINT "Notice_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing proposals need routing without issuing any invitation.
WITH leaders AS (
 SELECT i."eventId",bool_or(u.name ~* 'chủ tịch') AS chair,bool_or(u.name ~* 'tổng giám đốc') AS ceo
 FROM "Invitation" i JOIN "Account" a ON a.id=i."personId" JOIN "Unit" u ON u.id=a.position
 WHERE u.name !~* 'phó' GROUP BY i."eventId"
)
UPDATE "Event" e SET route=CASE WHEN l.chair AND l.ceo THEN 'BOTH' WHEN l.chair THEN 'CHAIR' ELSE 'CEO' END
FROM leaders l WHERE e.id=l."eventId" AND e.state='PENDING';
UPDATE "Event" SET route='COORDINATE' WHERE state='PENDING' AND route IS NULL;
ALTER TABLE "Event" ADD COLUMN "requesterId" TEXT REFERENCES "Person"(id);
ALTER TABLE "Invitation" ADD COLUMN "declineReason" TEXT,
  ADD COLUMN "respondedAt" TIMESTAMPTZ(3),
  ADD COLUMN "supplemental" BOOLEAN NOT NULL DEFAULT false;
COMMIT;

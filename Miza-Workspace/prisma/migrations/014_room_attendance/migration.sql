BEGIN;
ALTER TABLE "Event" ADD COLUMN "plannedEnd" TIMESTAMPTZ(3);
-- Do not issue invitations for finished, cancelled or finalized meetings.
WITH added AS (
 INSERT INTO "Invitation" ("eventId","personId","required","blocked","addedAt")
 SELECT e.id,e."requesterId",true,e.state<>'SCHEDULED',
   CASE WHEN e.state='SCHEDULED' AND e.start<=now() THEN now() END
 FROM "Event" e JOIN "Account" a ON a.id=e."requesterId"
 WHERE e.priority AND e."ownerId"<>e."requesterId" AND a.role='CHAIRMAN'
 AND a.verified AND NOT a.locked AND e."deletedAt" IS NULL AND e."finalizedAt" IS NULL
 AND e.state IN ('SCHEDULED','PENDING') AND e."end">now()
 ON CONFLICT ("personId","eventId") DO NOTHING
 RETURNING "eventId","personId",blocked
)
INSERT INTO "Notice"(id,"eventId","personId",message)
 SELECT 'chair99-'||"eventId","eventId","personId",'Lời mời họp ưu tiên dành cho Chủ tịch' FROM added WHERE NOT blocked;
COMMIT;

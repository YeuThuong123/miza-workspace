BEGIN;
ALTER TABLE "Account" DROP CONSTRAINT account_role_check;
ALTER TABLE "Account" ADD CONSTRAINT account_role_check CHECK(role IN ('ADMIN','EMPLOYEE','COORDINATOR','LEADER','CHAIRMAN','CHAIR_ASSISTANT'));
ALTER TABLE "Notice" ADD COLUMN "priorityId" TEXT;
CREATE INDEX "Notice_priorityId_idx" ON "Notice"("priorityId");
ALTER TABLE "Event" ADD COLUMN "requestedAt" TIMESTAMPTZ(3);
UPDATE "Event" e SET "requestedAt"=(SELECT min(at) FROM "Review" WHERE "eventId"=e.id AND action='Yêu cầu ưu tiên') WHERE priority;
UPDATE "Event" SET "requesterId"="ownerId" WHERE priority AND "requesterId" IS NULL AND "ownerId" IN (SELECT id FROM "Account" WHERE role='CHAIRMAN');
UPDATE "Notice" SET status='SUPERSEDED' WHERE status='QUEUED' AND "eventId" IN (SELECT id FROM "Event" WHERE NOT priority AND (state='PENDING' OR escalated));
WITH affected AS (
 UPDATE "Event" SET state='RETURNED',route=NULL,revision=revision+1,decision='Đã ngừng điều phối lãnh đạo. Vui lòng kiểm tra và gửi lại lịch.'
 WHERE NOT priority AND state='PENDING' AND "deletedAt" IS NULL RETURNING id,"ownerId",decision
)
INSERT INTO "Notice"(id,"eventId","personId",message) SELECT 'ret98-'||id,id,"ownerId",decision FROM affected;
UPDATE "Event" SET escalated=false WHERE escalated;
DELETE FROM "Grant" WHERE permission IN ('CHAIR','CEO','COORDINATE');
UPDATE "Account" SET role='CHAIR_ASSISTANT' WHERE current_database()='miza_review09' AND email='secretary@miza.test' AND role='COORDINATOR' AND id IN (SELECT "accountId" FROM "Grant" WHERE permission='PROXY');
COMMIT;

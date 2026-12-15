ALTER TABLE "Attendance" ADD COLUMN "absenceReason" VARCHAR(500);
CREATE INDEX "Invitation_pending_deadline" ON "Invitation" ("eventId") WHERE "reply"='PENDING' AND NOT "blocked" AND NOT "supplemental";

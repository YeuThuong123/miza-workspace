BEGIN;
-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "scopeId" TEXT,
ALTER COLUMN "role" SET DEFAULT 'EMPLOYEE';

-- CreateTable
CREATE TABLE "PermissionOverride" (
    "accountId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "level" TEXT NOT NULL,

    CONSTRAINT "PermissionOverride_pkey" PRIMARY KEY ("accountId","code")
);

-- CreateTable
CREATE TABLE "AccessChange" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "previous" JSONB NOT NULL,
    "updated" JSONB NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AccessChange_accountId_at_idx" ON "AccessChange"("accountId", "at");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_scopeId_fkey" FOREIGN KEY ("scopeId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermissionOverride" ADD CONSTRAINT "PermissionOverride_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE "Account" a SET role=CASE
 WHEN EXISTS (SELECT 1 FROM "Grant" g WHERE g."accountId"=a.id AND permission='DIRECT_CHAIR') THEN 'CHAIRMAN'
 WHEN EXISTS (SELECT 1 FROM "Grant" g WHERE g."accountId"=a.id AND permission IN ('CHAIR','CEO','PROXY','COORDINATE')) THEN 'COORDINATOR'
 ELSE 'EMPLOYEE' END WHERE role='USER';
ALTER TABLE "Account" ADD CONSTRAINT account_role_check CHECK(role IN ('ADMIN','EMPLOYEE','COORDINATOR','LEADER','CHAIRMAN'));
INSERT INTO "PermissionOverride" ("accountId",code,level)
 SELECT "accountId",code,'A' FROM "Grant" CROSS JOIN (VALUES ('work.detail'),('report.work'),('report.meet'),('report.attend')) AS x(code) WHERE permission='PERSONAL';
INSERT INTO "PermissionOverride" ("accountId",code,level)
 SELECT "accountId",code,'U' FROM "Grant" CROSS JOIN (VALUES ('priority.proxy'),('priority.keep'),('priority.cancel')) AS x(code) WHERE permission='PROXY' AND "accountId" IN (SELECT id FROM "Account" WHERE role='COORDINATOR');
COMMIT;

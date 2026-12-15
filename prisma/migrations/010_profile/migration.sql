-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "NameRequest" (
    "id" TEXT NOT NULL,
    "applicantId" TEXT NOT NULL,
    "oldName" TEXT NOT NULL,
    "newName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewerId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "note" TEXT,

    CONSTRAINT "NameRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "NameRequest_applicantId_createdAt_idx" ON "NameRequest"("applicantId", "createdAt");

-- CreateIndex
CREATE INDEX "NameRequest_status_createdAt_idx" ON "NameRequest"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "NameRequest" ADD CONSTRAINT "NameRequest_applicantId_fkey" FOREIGN KEY ("applicantId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NameRequest" ADD CONSTRAINT "NameRequest_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "NameRequest_pending" ON "NameRequest"("applicantId") WHERE "status" = 'PENDING';

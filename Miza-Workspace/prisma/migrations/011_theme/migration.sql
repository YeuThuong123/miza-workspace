ALTER TABLE "Account" ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'christmas' CHECK ("theme" IN ('miza', 'christmas'));

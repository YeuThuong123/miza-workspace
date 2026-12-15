BEGIN;
CREATE TABLE "Unit" (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL,
 "parentId" TEXT REFERENCES "Unit"(id) ON DELETE SET NULL ON UPDATE CASCADE,
 active BOOLEAN NOT NULL DEFAULT TRUE, revision INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX unit_label ON "Unit"(kind,coalesce("parentId",''),lower(btrim(name)));
CREATE TABLE "Grant" (
 "accountId" TEXT NOT NULL REFERENCES "Account"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 permission TEXT NOT NULL, PRIMARY KEY("accountId",permission)
);
CREATE TABLE "AdminLog" (
 id TEXT PRIMARY KEY, actor TEXT NOT NULL, target TEXT NOT NULL, action TEXT NOT NULL,
 at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "Account" ADD COLUMN "officeId" TEXT, ADD COLUMN locked BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN "lockReason" TEXT, ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;

-- Convert V0.2 labels to references, grouping old divisions within their own companies.
INSERT INTO "Unit"(id,kind,name) VALUES
 ('miza','COMPANY','Tập đoàn Miza'),('staff','POSITION','Chuyên viên');
INSERT INTO "Unit"(id,kind,name,"parentId") VALUES
 ('hq','SITE','Trụ sở Miza','miza'),('office','OFFICE','Văn phòng Miza','hq'),
 ('plan','DEPARTMENT','Ban KHĐH','hq'),('it','DEPARTMENT','Ban CNTT','hq'),
 ('prod','DEPARTMENT','Ban Sản xuất','hq'),('ops','DEPARTMENT','Ban Vận hành','hq'),
 ('fin','DEPARTMENT','Ban Tài chính','hq');
INSERT INTO "Unit"(id,kind,name)
 SELECT gen_random_uuid()::text,'COMPANY',trim(company) FROM "Account" ON CONFLICT DO NOTHING;
INSERT INTO "Unit"(id,kind,name)
 SELECT gen_random_uuid()::text,'POSITION',trim(position) FROM "Account" ON CONFLICT DO NOTHING;
UPDATE "Account" a SET company=u.id FROM "Unit" u WHERE u.kind='COMPANY' AND lower(u.name)=lower(trim(a.company));
UPDATE "Account" a SET position=u.id FROM "Unit" u WHERE u.kind='POSITION' AND lower(u.name)=lower(trim(a.position));
INSERT INTO "Unit"(id,kind,name,"parentId")
 SELECT gen_random_uuid()::text,'SITE','Cơ sở chính',id FROM "Unit" WHERE kind='COMPANY' AND id<>'miza';
INSERT INTO "Unit"(id,kind,name,"parentId")
 SELECT gen_random_uuid()::text,'DEPARTMENT',trim(a.department),s.id FROM "Account" a
 JOIN "Unit" s ON s."parentId"=a.company AND s.kind='SITE' ON CONFLICT DO NOTHING;
UPDATE "Account" a SET department=d.id FROM "Unit" d JOIN "Unit" s ON d."parentId"=s.id
 WHERE d.kind='DEPARTMENT' AND s."parentId"=a.company AND lower(d.name)=lower(trim(a.department));
ALTER TABLE "Account"
 ADD FOREIGN KEY(company) REFERENCES "Unit"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 ADD FOREIGN KEY(department) REFERENCES "Unit"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 ADD FOREIGN KEY(position) REFERENCES "Unit"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 ADD FOREIGN KEY("officeId") REFERENCES "Unit"(id) ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;

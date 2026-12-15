-- Only initialize the isolated acceptance account. Never overwrite an assignment.
WITH upgraded AS (
  UPDATE "Account" a SET revision = revision + 1
  WHERE current_database() = 'miza_review09'
    AND a.id = 'admin' AND a.email = 'admin@miza.test' AND a.role = 'ADMIN'
    AND a.verified AND NOT a.locked
    AND NOT EXISTS (SELECT 1 FROM "Grant" g WHERE g."accountId"=a.id
                    AND g.permission IN ('CEO','CHAIR','COORDINATE'))
  RETURNING id
), added AS (
  INSERT INTO "Grant" ("accountId",permission)
  SELECT id, route FROM upgraded CROSS JOIN (VALUES ('CEO'),('CHAIR')) r(route)
  RETURNING "accountId"
)
INSERT INTO "AdminLog" (id,actor,target,action)
SELECT '012_routes_' || "accountId",'migration-012',"accountId",'DEMO_CEO_CHAIR'
FROM added GROUP BY "accountId";

ALTER TABLE "LegacyDocument" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Legacy documents require institution membership"
ON "LegacyDocument" FOR ALL
USING (
  auth.role() = 'service_role'
  OR EXISTS (
    SELECT 1
    FROM "Institution" i
    JOIN "Membership" m ON m."institutionId" = i."id"
    JOIN "User" u ON u."id" = m."userId"
    WHERE i."mongoId" = "LegacyDocument"."institutionId"
      AND u."supabaseAuthId" = auth.uid()::text
  )
  OR EXISTS (
    SELECT 1
    FROM "User" u
    JOIN "UserRole" ur ON ur."userId" = u."id"
    JOIN "Role" r ON r."id" = ur."roleId"
    WHERE u."supabaseAuthId" = auth.uid()::text
      AND r."name" = 'SUPER_ADMIN'
  )
)
WITH CHECK (
  auth.role() = 'service_role'
  OR EXISTS (
    SELECT 1
    FROM "Institution" i
    JOIN "Membership" m ON m."institutionId" = i."id"
    JOIN "User" u ON u."id" = m."userId"
    WHERE i."mongoId" = "LegacyDocument"."institutionId"
      AND u."supabaseAuthId" = auth.uid()::text
  )
  OR EXISTS (
    SELECT 1
    FROM "User" u
    JOIN "UserRole" ur ON ur."userId" = u."id"
    JOIN "Role" r ON r."id" = ur."roleId"
    WHERE u."supabaseAuthId" = auth.uid()::text
      AND r."name" = 'SUPER_ADMIN'
  )
);

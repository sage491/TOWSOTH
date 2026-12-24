# Supabase PostgreSQL Migration

## Current state

MongoDB data is mirrored into `LegacyDocument` JSONB compatibility storage.
All existing controllers and API contracts remain available through the
Supabase compatibility model while core identity and institution tables live
in normalized Prisma models.

## Files

- `schema.prisma` — baseline PostgreSQL schema.
- `migrations/20261224_init/migration.sql` — baseline migration and RLS
  defense-in-depth rules.
- `src/database/` — repository interfaces and PostgreSQL implementations.
- `src/auth/supabaseAuth.js` — Supabase JWT verification and application-user
  mapping helper.
- `scripts/audit-mongo-schema.js` — read-only MongoDB model inventory.

## Commands

```bash
npm run db:validate
npm run db:generate
npm run db:audit-mongo
npm run db:deploy
```

`db:deploy` only runs after `DATABASE_URL` and `DIRECT_DATABASE_URL` are set
to the target Supabase database. Do not run it against production without the
controlled cutover procedure.

## Cutover guard

Set `DATABASE_PROVIDER=supabase` only after:

1. Supabase and staging databases have been provisioned.
2. The baseline migration has been applied to staging.
3. MongoDB data has been exported and reconciled.
4. Authentication mapping has been verified.
5. Institution isolation and quiz submission tests pass.
6. A MongoDB backup and rollback window are approved.

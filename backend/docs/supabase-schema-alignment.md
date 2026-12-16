# Supabase schema alignment — DR saleh sabry

The backend Prisma schema now maps the existing `public` tables rather than creating a second pharmacy schema.

## Canonical mappings

| Prisma model | Existing Supabase table |
|---|---|
| User | profiles |
| Category | medicine_categories |
| Product | medicines |
| ProductBatch | inventory_batches |
| Order | orders |
| OrderItem | order_items |
| Prescription | prescriptions |
| PrescriptionReview | prescription_reviews |

The database migration `unify_supabase_auth_and_order_prescriptions` was applied to project `fsdaxuxilliofkgldcki`. It adds only:
- nullable `orders.prescription_id` and its foreign key/index, so orders can reference the prescription they require;
- a private `SECURITY DEFINER` trigger function that creates a `profiles` row after Supabase Auth creates a user. The role is always the database default (`customer`); user-editable metadata is never used to grant roles. Two privilege hardening changes were also applied: authenticated users cannot insert their own profile rows or update `profiles.role`; they may update only `full_name` and `phone`. This closes a role-escalation path in the original self-update policy.

No existing rows or tables were deleted. Verification confirmed the new column and Auth trigger exist. Current data counts are zero for profiles, medicines, batches, orders, and prescriptions.

## Backend environment

Copy `.env.example` to `.env` and set:
- `DATABASE_URL`: the Supabase PostgreSQL connection string (use the Supabase pooler connection for serverless runtime where appropriate);
- `SUPABASE_URL`: `https://fsdaxuxilliofkgldcki.supabase.co`;
- `SUPABASE_ANON_KEY`: the project's publishable key or legacy anon key.

Never put a service-role/secret key in Flutter or browser environment variables. The NestJS guard validates bearer tokens through Supabase Auth `getUser()` and loads the role from `public.profiles`.

## Auth and roles

Flutter and NestJS now use the same Supabase Auth user UUID. The profile role is stored in `public.profiles.role` (`admin`, `pharmacist`, `customer`). New self-registered accounts default to `customer`; staff/admin roles must be assigned by an authorized administrator, not from signup metadata.

## Important limitations before production

- The admin Next.js screen in this archive still contains demo seed data and must be wired to the authenticated API before it is used operationally.
- Flutter currently queries Supabase directly. Its RLS policies must remain the enforcement layer for direct client access; do not expose service-role credentials.
- Inventory movements are not stored in the current eight-table schema. This implementation updates batch quantities but does not yet provide a full stock movement audit log.
- Build/deployment verification could not be completed in this environment because package installation/Prisma CLI validation timed out. Run `npm ci`, `npx prisma validate`, `npx prisma generate`, and `npm run build` in the backend before deploying.

# Supabase schema alignment — DR saleh sabry

The backend Prisma schema now maps the existing `public` tables rather than creating a second pharmacy schema.

## Canonical mappings

| Prisma model | Existing Supabase table |
|---|---|
| User | profiles |
| Category | medicine_categories |
| Product | medicines |
| ProductBatch | inventory_batches |
| CatalogProduct | catalog_products |
| ProductBarcode | product_barcodes |
| StockMovement | stock_movements |
| Order | orders |
| OrderItem | order_items |
| Prescription | prescriptions |
| PrescriptionReview | prescription_reviews |

The database migration `unify_supabase_auth_and_order_prescriptions` was applied to project `fsdaxuxilliofkgldcki`. It adds only:
- nullable `orders.prescription_id` and its foreign key/index, so orders can reference the prescription they require;
- a private `SECURITY DEFINER` trigger function that creates a `profiles` row after Supabase Auth creates a user. The role is always the database default (`customer`); user-editable metadata is never used to grant roles. Two privilege hardening changes were also applied: authenticated users cannot insert their own profile rows or update `profiles.role`; they may update only `full_name` and `phone`. This closes a role-escalation path in the original self-update policy.

No existing rows or tables were deleted. Verification confirmed the new column and Auth trigger exist. Current data counts are zero for profiles, medicines, batches, orders, and prescriptions.

Guest checkout was enabled by the additive Supabase migration `enable_guest_customer_orders_and_public_catalog`. It makes `orders.customer_id` nullable, stores a guest's contact name, phone, and delivery address, and exposes the safe `get_public_catalog()` RPC to `anon` and `authenticated`. The migration is recorded in Supabase migration history; do not rerun it through `prisma migrate dev`.

The pharmacy catalog and store stock are separate logical tables in the same Supabase PostgreSQL database so stock and order updates can stay transactional. The additive migration `add_shared_catalog_and_stock_movement_ledger` has been applied and recorded in Supabase migration history. It creates the shared product catalog, packaging barcodes, and an auditable stock movement ledger; it backfills existing medicines and opening batch balances without deleting existing rows.

The admin product screen accepts CSV imports using `admin/public/catalog-import-template.csv`. The source selector records EDA or supplier provenance; official retail prices are accepted only from EDA imports. Rows must include `nameAr` and either `barcode` or a stable `sourceReference`. The EDA site links to its registered-drug search service at `http://eservices.edaegypt.gov.eg/EDASearch/SearchRegDrugs.aspx`; no bulk feed is configured here, so import an authorized CSV export. Supplier Excel sheets must be saved as CSV first. No product file was supplied, so the catalog is not populated with unverified or fabricated entries.

The staff app scans a barcode to look up the global catalog, link a local medicine if needed, receive a batch, or count a selected batch. Manual barcode entry is available when camera access is unavailable. The backend records receipts, stock counts, adjustments, order deductions, and returns in `stock_movements`; it uses FEFO batch ordering when orders consume stock.

## Backend environment

Copy `.env.example` to `.env` and set:
- `DATABASE_URL`: the Supabase PostgreSQL connection string (use the Supabase pooler connection for serverless runtime where appropriate);
- `SUPABASE_URL`: `https://fsdaxuxilliofkgldcki.supabase.co`;
- `SUPABASE_ANON_KEY`: the project's publishable key or legacy anon key.

Never put a service-role/secret key in Flutter or browser environment variables. The NestJS guard validates bearer tokens through Supabase Auth `getUser()` and loads the role from `public.profiles`.

## Auth and roles

Flutter and NestJS now use the same Supabase Auth user UUID. The profile role is stored in `public.profiles.role` (`admin`, `pharmacist`, `customer`). New self-registered accounts default to `customer`; staff/admin roles must be assigned by an authorized administrator, not from signup metadata.

## Important limitations before production

- Guest checkout and catalog/inventory migrations are applied and verified. The catalog, barcode, and stock-ledger tables remain unavailable to anonymous and authenticated PostgREST clients; use the backend endpoints.
- The scanner and staff stock/order screens require `BACKEND_API_URL` to include the API prefix (for example, `/api/v1`) and camera permission on the device. Flutter is not installed in this environment, so run `flutter pub get` and `flutter analyze lib` in `staff_app` or let the Android workflow verify the scanner build.
- The catalog import creates and updates records only from administrator-supplied CSV files; it does not scrape EDA or supplier websites. Verify every imported registration, price, barcode, and prescription flag against the source before making products available for sale.
- The two additive guest-checkout and catalog/inventory migrations are applied. No external product catalog was imported; only existing medicine rows were backfilled. Run `npx prisma validate`, `npx prisma generate`, and `npm run build` in `backend` as part of deployment verification.

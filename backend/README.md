# Backend API — DR saleh sabry

NestJS API backed by the existing Supabase PostgreSQL database and Supabase Auth.

## Local development

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to the Supabase PostgreSQL pooler connection string and set the Supabase URL and publishable/anon key.
3. Install dependencies and generate Prisma Client:

   ```sh
   npm install
   npx prisma validate
   npx prisma generate
   npm run start:dev
   ```

4. Check `GET http://localhost:3000/api/v1/health` and open `http://localhost:3000/api/docs`.

The health endpoint verifies database connectivity. Production CORS requires an explicit comma-separated `ALLOWED_ORIGINS` list. Requests without an `Origin` header (for example, native mobile clients) are allowed; browser origins must match the list.

## Deploy to Vercel

Import the GitHub repository as a separate Vercel project and set **Root Directory** to `backend`. The API is exposed through the Vercel Node function in `api/[[...path]].ts`.

Set these project environment variables in Vercel (never commit their values):

- `DATABASE_URL`: Supabase PostgreSQL connection string, preferably the transaction pooler URL for serverless use.
- `SUPABASE_URL`: the Supabase project URL.
- `SUPABASE_ANON_KEY`: the project's publishable key or legacy anon key. Never use `service_role`.
- `ALLOWED_ORIGINS`: comma-separated production origins that may call the API, including the admin site's exact Vercel domain.

After deployment, verify `https://<api-domain>/api/v1/health` reports `status: "ok"` and `database: "connected"`. The endpoint returns an error when the database is unavailable; it does not report a false healthy state.

Do not run `prisma migrate dev` against production. The Prisma models are aligned to the existing Supabase schema; see `docs/supabase-schema-alignment.md`.

## Authentication and roles

`POST /api/v1/auth/login` authenticates against Supabase Auth and returns a Supabase bearer token. Protected endpoints validate that token and read the user's role from `profiles.role`. Public registration always receives the `customer` role.

Available routes include products, categories, inventory batches, customer orders, prescription submission/review, admin metrics, and health. Swagger documents the API at `/api/docs`.

Guest checkout is `POST /api/v1/orders/guest`. It calculates prices and stock on the server and rejects prescription-only medicines for guests. Apply `docs/guest-checkout.sql` to the existing Supabase database before enabling this route in production.

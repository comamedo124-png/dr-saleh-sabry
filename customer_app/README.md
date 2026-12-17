# تطبيق العملاء — DR saleh sabry

Flutter app connected to the existing Supabase project.

## Run
```bash
flutter pub get
flutter run \
  --dart-define=SUPABASE_URL=https://fsdaxuxilliofkgldcki.supabase.co \
  --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY \
  --dart-define=BACKEND_API_URL=https://YOUR_API_HOST
```

Never put a Supabase service-role key in the app. Use only the publishable/anon key and enforce access with RLS.

Enable anonymous sign-ins in Supabase Auth. The app creates and persists a guest session automatically; customers do not need to register or log in. `BACKEND_API_URL` must point to the deployed NestJS API host. Orders are submitted to `/api/v1/orders`; the server validates stock and prices, and the customer's name, phone, and delivery address are included in the order note for the administration dashboard. The customer app does not write to Supabase tables directly.

## Deploy the web app to Vercel

Create a Vercel project from this repository with `customer_app` as its root directory. Add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `BACKEND_API_URL` as Production environment variables. The Vercel build script installs Flutter, checks the Dart sources, and builds the static web app.

## Build Android APK

The GitHub Actions workflow builds Android APKs and a customer web artifact. Add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `BACKEND_API_URL` as repository Actions secrets, then run **Build DR Saleh Android APKs** from the Actions tab. The generated APKs and customer web build are downloadable workflow artifacts.

The customer app opens directly on the medicine catalog, supports a shopping cart and checkout without a customer account, and sends orders to the backend for the administration API. Configure the `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `BACKEND_API_URL` GitHub Actions secrets to build order-enabled artifacts.

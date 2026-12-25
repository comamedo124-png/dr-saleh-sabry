# تطبيق العملاء — DR saleh sabry

Flutter app connected to the existing Supabase project.

## Run
```bash
flutter pub get
<<<<<<< HEAD
flutter run --dart-define=SUPABASE_URL=https://fsdaxuxilliofkgldcki.supabase.co --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY --dart-define=BACKEND_API_URL=https://YOUR_API_DOMAIN/api/v1
=======
flutter run \
  --dart-define=SUPABASE_URL=https://fsdaxuxilliofkgldcki.supabase.co \
  --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY \
  --dart-define=BACKEND_API_URL=https://YOUR_API_HOST
>>>>>>> 2af1252f9481d80af5b3298d1f9f452ac367e2d4
```

Never put a Supabase service-role key in the app. Use only the publishable/anon key and enforce access with RLS.

Enable anonymous sign-ins in Supabase Auth. The app creates and persists a guest session automatically; customers do not need to register or log in. `BACKEND_API_URL` must point to the deployed NestJS API host. Orders are submitted to `/api/v1/orders`; the server validates stock and prices, and the customer's name, phone, and delivery address are included in the order note for the administration dashboard. The customer app does not write to Supabase tables directly.

## Deploy the web app to Vercel

<<<<<<< HEAD
Create a Vercel project from this repository with `customer_app` as its root directory. Add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `BACKEND_API_URL` as Production environment variables. `BACKEND_API_URL` must end in `/api/v1`; it is required to submit orders but not to browse the catalog or use the local cart.

Guest browsing uses the safe Supabase RPC `get_public_catalog`; apply `backend/docs/guest-checkout.sql` to the existing project before deploying this version. The catalog RPC exposes sale prices and available quantity only, not purchase costs. The cart is stored locally on the device. Checkout sends product IDs and quantities to the backend; the server calculates prices and stock. Guests can order non-prescription products with a contact name, phone, and delivery address. Prescription products require a signed-in account and an approved prescription.
=======
Create a Vercel project from this repository with `customer_app` as its root directory. Add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `BACKEND_API_URL` as Production environment variables. The Vercel build script installs Flutter, checks the Dart sources, and builds the static web app.
>>>>>>> 2af1252f9481d80af5b3298d1f9f452ac367e2d4

## Build Android APK

The GitHub Actions workflow builds Android APKs and a customer web artifact. Add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `BACKEND_API_URL` as repository Actions secrets, then run **Build DR Saleh Android APKs** from the Actions tab. The generated APKs and customer web build are downloadable workflow artifacts.

<<<<<<< HEAD
Account creation and sign-in are optional for browsing and cart use. Signed-in customers can view their account orders and upload prescriptions. Validate the private `prescriptions` storage bucket policies and complete the backend deployment before processing real orders.
=======
The customer app opens directly on the medicine catalog, supports a shopping cart and checkout without a customer account, and sends orders to the backend for the administration API. Configure the `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `BACKEND_API_URL` GitHub Actions secrets to build order-enabled artifacts.
>>>>>>> 2af1252f9481d80af5b3298d1f9f452ac367e2d4

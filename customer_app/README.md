# تطبيق العملاء — DR saleh sabry

Flutter app connected to the existing Supabase project.

## Run
```bash
flutter pub get
flutter run --dart-define=SUPABASE_URL=https://fsdaxuxilliofkgldcki.supabase.co --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Never put a Supabase service-role key in the app. Use only the publishable/anon key and enforce access with RLS.

## Deploy the web app to Vercel

Create a Vercel project from this repository with `customer_app` as its root directory. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as Production environment variables. The Vercel build script installs Flutter, checks the Dart sources, and builds the static web app.

## Build Android APK

The GitHub Actions workflow builds Android APKs and a customer web artifact. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as repository Actions secrets, then run **Build DR Saleh Android APKs** from the Actions tab. The generated APKs and customer web build are downloadable workflow artifacts.

The customer app currently supports account sign-in, browsing medicines, viewing the signed-in customer's orders, and uploading prescriptions. Order creation is not implemented yet; validate Supabase RLS and the private `prescriptions` storage bucket before using real customer data.

# تطبيق الإدارة والصيدلي — DR saleh sabry

Flutter app using Supabase Auth and the authenticated pharmacy backend for stock, orders, and prescription reviews.

## Run
```bash
flutter pub get
flutter run --dart-define=SUPABASE_URL=https://fsdaxuxilliofkgldcki.supabase.co --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY --dart-define=BACKEND_API_URL=https://YOUR_BACKEND_HOST/api/v1
```

The inventory screen scans product barcodes for receiving batches and counting stock; tapping a batch shows its movement history. If the camera is unavailable, enter the barcode manually. Camera scanning on web requires HTTPS and browser camera permission.

Never put a Supabase service-role key in the app. The staff app uses only the publishable/anon key and the signed-in user's access token; the backend checks the staff role for operational endpoints.

The staff app does not allow self-registration. After sign-in it loads the account role from `profiles` and only opens staff screens for `admin` or `pharmacist`. Keep equivalent role restrictions in database RLS; the UI gate is not a replacement for server-side authorization.

Before using barcode workflows, apply and verify `backend/docs/catalog-inventory-migration.sql` in Supabase, deploy the matching backend, and configure `BACKEND_API_URL`. The admin app imports trusted product CSV files using `admin/public/catalog-import-template.csv`; convert supplier Excel files to CSV before importing.

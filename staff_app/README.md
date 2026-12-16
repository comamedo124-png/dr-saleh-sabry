# تطبيق الإدارة والصيدلي — DR saleh sabry

Flutter app connected to the existing Supabase project.

## Run
```bash
flutter pub get
flutter run --dart-define=SUPABASE_URL=https://fsdaxuxilliofkgldcki.supabase.co --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Never put a Supabase service-role key in the app. Use only the publishable/anon key and enforce access with RLS.

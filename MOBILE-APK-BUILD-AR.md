# بناء تطبيقي DR saleh sabry بصيغة APK

## إعداد GitHub Actions
1. ارفع مجلد المشروع إلى مستودع GitHub باسم `dr-saleh-sabry`.
2. افتح Settings ثم Secrets and variables ثم Actions.
3. أضف السرّين التاليين:
   - `SUPABASE_URL`: عنوان مشروع Supabase.
   - `SUPABASE_PUBLISHABLE_KEY`: مفتاح Publishable الخاص بالمشروع (لا تستخدم service_role).
4. افتح تبويب Actions وشغّل `Build DR Saleh Android APKs` باستخدام Run workflow.
5. بعد نجاح عمليتي البناء، نزّل ملفي Artifacts:
   - `dr-saleh-customer-apk`
   - `dr-saleh-staff-apk`

يُنشئ الـ workflow ملفات Android الأصلية الناقصة، ثم يثبت الحزم ويشغّل `flutter analyze` ويبني APK release لكل تطبيق. لن تُنتج ملفات APK قبل رفع المشروع وتشغيل الـ workflow بنجاح.

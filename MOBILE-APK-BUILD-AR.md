# بناء تطبيقات DR saleh sabry

## إعداد GitHub Actions
1. ارفع مجلد المشروع إلى مستودع GitHub باسم `dr-saleh-sabry`.
2. افتح Settings ثم Secrets and variables ثم Actions.
3. أضف السرّين التاليين:
   - `SUPABASE_URL`: عنوان مشروع Supabase.
   - `SUPABASE_PUBLISHABLE_KEY`: مفتاح Publishable الخاص بالمشروع (لا تستخدم service_role).
4. افتح تبويب Actions وشغّل `Build DR Saleh Android APKs` باستخدام Run workflow.
5. بعد نجاح البناء، نزّل ملفات Artifacts:
   - `dr-saleh-customer-apk`
   - `dr-saleh-staff-apk`
   - `dr-saleh-customer-web`

يُنشئ الـ workflow ملفات المنصة الناقصة، ثم يثبت الحزم ويفحص كود Dart ويبني APK release للتطبيقين، ونسخة ويب لتطبيق العميل. للنشر على Vercel، استورد المستودع وحدد `customer_app` كـ Root Directory، وأضف `SUPABASE_URL` و`SUPABASE_PUBLISHABLE_KEY` كمتغيري بيئة Production. لن تُنتج الملفات قبل تشغيل الـ workflow بنجاح.

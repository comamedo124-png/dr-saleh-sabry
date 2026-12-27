# تطبيق العملاء — DR saleh sabry

تطبيق Flutter للعملاء، يبدأ مباشرة بكتالوج الأدوية ولا يفرض إنشاء حساب أو تسجيل الدخول للتصفح وإرسال طلبات المنتجات التي لا تتطلب وصفة طبية.

## التشغيل محليًا

```bash
flutter pub get
flutter run \
  --dart-define=SUPABASE_URL=https://fsdaxuxilliofkgldcki.supabase.co \
  --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY \
  --dart-define=BACKEND_API_URL=https://dr-saleh-sabry-backend-api.vercel.app/api/v1
```

## السلوك والبيانات
- التصفح والبحث والسلة متاحة دون تسجيل دخول.
- تُحمّل المنتجات والكميات وأسعار البيع من RPC آمن باسم `get_public_catalog`.
- تُحفظ السلة محليًا على الجهاز.
- عند تأكيد الطلب، يرسل التطبيق معرفات المنتجات والكميات وبيانات الاتصال إلى NestJS؛ الخادم يعيد احتساب السعر ويتحقق من المخزون ويخصم الدفعات داخل معاملة قاعدة البيانات.
- يمكن للعميل إرسال طلب ضيف للأدوية التي لا تتطلب روشتة، مع الاسم ورقم الهاتف والعنوان.
- تسجيل الدخول اختياري، ويُستخدم لميزات الحساب ورفع الروشتات. الأدوية التي تتطلب وصفة تحتاج حسابًا وروشتة معتمدة.
- لا تضع مفتاح Supabase service-role أو أي سر خادمي داخل تطبيق Flutter.

## نشر تطبيق الويب على Vercel
أنشئ مشروع Vercel مرتبطًا بهذا المستودع واجعل `customer_app` هو Root Directory. اضبط متغيرات Production وPreview:
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `BACKEND_API_URL` — يجب أن ينتهي بـ `/api/v1`.

سكربت البناء يثبت Flutter، ويحل الاعتماديات، ويشغّل التحليل، ثم يبني Flutter Web.

## بناء Android APK
يشغّل Workflow `Build DR Saleh Android APKs` بناء تطبيق العميل والموظف. أضف `SUPABASE_URL` و`SUPABASE_PUBLISHABLE_KEY` كـ GitHub Actions secrets، وأضف `BACKEND_API_URL` كـ repository variable أو secret. ستُرفع ملفات APK ونسخة الويب كـ Workflow artifacts.

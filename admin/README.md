# DR saleh sabry — Admin Dashboard
لوحة إدارة عربية RTL باستخدام Next.js 14.

## التشغيل
1. Node.js 20+
2. انسخ `.env.example` إلى `.env.local`.
3. اضبط `API_URL` على عنوان NestJS متضمناً `/api/v1`، واضبط مفاتيح Supabase المطلوبة من ملف المثال.
4. `npm install`
5. `npm run dev`
6. افتح `http://localhost:3001`

## الأقسام
الرئيسية، الأدوية، المخزون والدفعات، الطلبات، الروشتات، العملاء، التقارير، الإعدادات.

## ربط الـ Backend
اضبط `API_URL` في `.env.local` محليًا، وفي Vercel كمتغير خادم (بدون بادئة `NEXT_PUBLIC_`) على عنوان NestJS مع `/api/v1`. لا تضع مفاتيح أو رموز دخول في متغيرات عامة.

تسجيل الدخول يقبل حساب `admin` فقط، وتحفظ رموز Supabase في ملفات تعريف ارتباط `HttpOnly`؛ تمر طلبات اللوحة عبر مسارات Next.js الخادمية بدل كشف Bearer token للمتصفح. تحتاج اللوحة إلى Backend منشور ومتصل بقاعدة البيانات قبل عرض البيانات أو تنفيذ CRUD.

تدعم صفحة المنتجات استيراد CSV من هيئة الدواء المصرية أو من مورد، وفق نموذج `public/catalog-import-template.csv`. يجب تصدير ملفات Excel إلى CSV أولًا؛ يلزم وجود `nameAr` و`barcode` أو `sourceReference`. الأسعار الرسمية لا تُحدّث إلا عند اختيار مصدر EDA.

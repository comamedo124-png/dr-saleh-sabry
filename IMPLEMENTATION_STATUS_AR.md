# حالة توحيد الربط — DR saleh sabry

## ما تم تنفيذه

- جعل `dr-saleh-sabry` الحالي في Supabase هو المصدر الوحيد للبيانات.
- مطابقة Prisma مع الجداول الثمانية الموجودة: `profiles`, `medicine_categories`, `medicines`, `inventory_batches`, `orders`, `order_items`, `prescriptions`, `prescription_reviews`.
- استبدال JWT المنفصل في NestJS بالتحقق من جلسة Supabase Auth نفسها المستخدمة في Flutter.
- جعل الأدوار تُقرأ من `profiles.role` فقط.
- إضافة ارتباط اختياري بين الطلب والروشتة.
- إضافة Trigger لإنشاء `profiles` تلقائيًا بعد إنشاء مستخدم Supabase Auth.
- منع المستخدم العادي من إدخال صف profile بنفسه أو تعديل role، والسماح له بتعديل الاسم والهاتف فقط.
- التحقق من وجود العمود والعلاقة والـ Trigger وصلاحيات الأعمدة على قاعدة البيانات الحية.

## ما لم يُنجز بعد — لا تستخدمه للإنتاج قبل إكماله

- لوحة Next.js لا تزال تحتوي بيانات عرض تجريبية، وتحتاج ربطًا فعليًا بالـ API مع شاشة دخول.
- يجب تحويل إجراءات تطبيق الموظف (اعتماد الروشتات وتغيير الطلبات) إلى استدعاءات Backend حتى تعمل قواعد الأعمال وحجز المخزون في مسار واحد.
- جدول حركات المخزون غير موجود ضمن الجداول الحالية؛ لا يوجد حتى الآن سجل تدقيق لكل حركة.
- لم يكتمل اختبار بناء NestJS/Prisma أو تطبيقات Flutter أو APK؛ تثبيت الحزم/تشغيل Prisma CLI لم يكتمل في بيئة التنفيذ.
- لم يتم نشر النسخة المعدلة على Vercel؛ لا يمكن اعتبارها منشورة أو جاهزة للتشغيل.

## تشغيل وفحص Backend محليًا

1. انسخ `backend/.env.example` إلى `backend/.env` واملأ `DATABASE_URL` و`SUPABASE_ANON_KEY`.
2. من مجلد `backend` نفّذ:
   `npm install`
   `npx prisma validate`
   `npx prisma generate`
   `npm run build`
3. اختبر `/api/v1/health` ثم تسجيل الدخول باستخدام Access Token صادر من Supabase.
4. لا تستخدم `prisma migrate dev` على قاعدة الإنتاج.

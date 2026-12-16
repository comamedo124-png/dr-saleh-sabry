# Backend API — DR saleh sabry

المرحلة التأسيسية للـ Backend باستخدام NestJS + Prisma + PostgreSQL.

## ما تم تجهيزه
- NestJS API مع `/api/v1`.
- اتصال PostgreSQL من خلال Prisma.
- تسجيل عميل جديد وتسجيل الدخول باستخدام bcrypt وJWT.
- واجهات قراءة المنتجات والبحث والتقسيم إلى صفحات.
- إنشاء منتج وقسم.
- Swagger API documentation.
- مخطط قاعدة بيانات يشمل المستخدمين والأقسام والمنتجات ودفعات المخزون والروشتات والطلبات والمدفوعات.

## التشغيل محليًا
1. ثبّت Node.js 20+ وDocker.
2. انسخ `.env.example` إلى `.env`، وغيّر كلمات المرور والمفاتيح السرية.
3. شغّل قاعدة البيانات:
   `docker compose up -d`
4. ثبّت الحزم:
   `npm install`
5. أنشئ Prisma Client:
   `npx prisma generate`
6. أنشئ الجداول:
   `npx prisma migrate dev --name init`
7. شغّل الخادم:
   `npm run start:dev`

العناوين:
- Health: `GET http://localhost:3000/api/v1/health`
- Swagger: `http://localhost:3000/api/docs`
- Register: `POST /api/v1/auth/register`
- Login: `POST /api/v1/auth/login`
- Products: `GET /api/v1/products`
- Categories: `GET /api/v1/categories`

## أمثلة طلبات
Register:
```json
{
  "fullName": "عميل تجريبي",
  "phone": "01000000000",
  "email": "customer@example.com",
  "password": "ChangeMe123"
}
```

Login:
```json
{
  "phone": "01000000000",
  "password": "ChangeMe123"
}
```

Create product:
```json
{
  "nameAr": "اسم منتج تجريبي",
  "nameEn": "Sample Product",
  "requiresPrescription": false
}
```

## تنبيه أمني مهم قبل الإنتاج
هذه نسخة تأسيسية وليست جاهزة للنشر التجاري بعد. مسارات إنشاء الأقسام والمنتجات تحتاج حاليًا إلى حراسة صلاحيات Admin/Pharmacist قبل إتاحتها على الإنترنت. كما يجب إضافة Refresh Tokens، rate limiting، سجل تدقيق، إدارة رفع ملفات خاصة، واختبارات، والتحقق القانوني/الصيدلي من تدفقات صرف الأدوية. لا تستخدم بيانات مرضى حقيقية في بيئة التطوير.


## Added in phase 3
- Role guards: `ADMIN`, `PHARMACIST`, `INVENTORY_MANAGER`, `CUSTOMER`.
- Inventory batch APIs, stock adjustments, and expiry alerts.
- Server-side product pricing and order totals.
- FEFO batch allocation and transactional stock decrement.
- Prescription submission and pharmacist review queue.
- Admin dashboard metrics and recent orders.

See `docs/phase-3.md` for endpoint details and production hardening notes.


## Supabase integration (current)

The backend Prisma models map to the existing Supabase `public` tables. Do not run `prisma migrate dev` against production. See `docs/supabase-schema-alignment.md` for the exact mappings, applied additive database changes, Auth behavior, and remaining production checklist.

Authentication uses the same Supabase Auth bearer token as Flutter. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `DATABASE_URL` from the existing `dr-saleh-sabry` Supabase project. The backend resolves roles from `profiles.role`; self-signup always creates a `customer`.

Before deployment, run:

```bash
npm install
npx prisma validate
npx prisma generate
npm run build
```

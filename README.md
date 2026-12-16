# DR saleh sabry — Pharmacy System

مشروع نظام الصيدلية: لوحة إدارة عربية RTL + Backend API باستخدام NestJS وPrisma.

## محتويات المستودع

- `admin/` — لوحة الإدارة Next.js (واجهة تجريبية ببيانات محلية حاليًا).
- `backend/` — API باستخدام NestJS، Prisma، PostgreSQL، وإدارة المنتجات والطلبات والمخزون والروشتات والمستخدمين.

> تطبيق Flutter للعميل/الصيدلي، وربط Supabase الفعلي، وإعداد النشر لم تكتمل بعد. لا تضع أي مفاتيح سرية في GitHub.

## تشغيل لوحة الإدارة

```powershell
cd admin
npm install
npm run dev
```

## تشغيل Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
# حدّث DATABASE_URL وJWT_SECRET داخل backend/.env
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
```

## GitHub

المستودع المستهدف: https://github.com/comamedo124-png/dr-saleh-sabry

على Windows افتح PowerShell داخل مجلد المشروع وشغّل `publish-to-github.ps1`.

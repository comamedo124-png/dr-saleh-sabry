# المرحلة الثالثة — الصلاحيات والمخزون والطلبات والروشتات ولوحة الإدارة

## الصلاحيات
- CUSTOMER: إنشاء طلباته ورفع روشتاته وعرض طلباته.
- PHARMACIST: مراجعة الروشتات وتحديث مراحل تجهيز الطلبات.
- INVENTORY_MANAGER: إضافة دفعات المخزون والتسويات ومراجعة تنبيهات الصلاحية.
- ADMIN: صلاحيات لوحة الإدارة ومراجعة الطلبات والروشتات.

## Endpoints
### Inventory (ADMIN, INVENTORY_MANAGER)
- `GET /api/v1/inventory/batches`
- `POST /api/v1/inventory/batches`
- `POST /api/v1/inventory/adjust`
- `GET /api/v1/inventory/expiry-alerts?days=90`

### Prescriptions
- `POST /api/v1/prescriptions` — CUSTOMER
- `GET /api/v1/prescriptions/mine` — CUSTOMER
- `GET /api/v1/prescriptions/queue` — ADMIN, PHARMACIST
- `POST /api/v1/prescriptions/:id/review` — ADMIN, PHARMACIST

### Orders
- `POST /api/v1/orders` — CUSTOMER
- `GET /api/v1/orders/mine` — CUSTOMER
- `GET /api/v1/orders?status=PENDING` — ADMIN, PHARMACIST, INVENTORY_MANAGER
- `PATCH /api/v1/orders/:id/status` — ADMIN, PHARMACIST

### Admin dashboard
- `GET /api/v1/admin/dashboard` — ADMIN

## Business rules included
- Prices are loaded from server-side stock batches; clients cannot submit prices.
- Batches are considered in expiry-first (FEFO) order.
- Stock is reserved/decremented transactionally for orders not waiting on prescription review.
- Prescription-required products require a prescription attached to the order.
- Approval/rejection updates linked orders waiting for prescription review.
- Order status changes follow an allowed transition map.
- Monetary values are represented as Decimal in the database and API.

## Before production
- Implement private file upload (S3-compatible storage) rather than accepting arbitrary image URLs.
- Add rate limiting, refresh-token rotation, audit logging for prescription review and admin changes.
- Harden stock reservation against concurrent checkout with retry handling and row-level locking / conditional updates.
- Add payment provider integration and reconciliation, delivery fees by zone, cancellation stock-restoration flow, and tests.
- Add route-level authorization tests and seed a first admin via a secure one-time CLI command; never expose public admin registration.
- Review pharmacy regulations and pharmacist workflows applicable in the operating country.

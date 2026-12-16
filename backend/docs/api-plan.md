# API roadmap

## Available in this starter
- `GET /api/v1/health`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/products?q=&categoryId=&page=&limit=`
- `GET /api/v1/products/:id`
- `POST /api/v1/products`
- `GET /api/v1/categories`
- `POST /api/v1/categories`

## Next implementation increments
1. JWT authentication guard and role-based authorization for staff routes.
2. Inventory batch creation, stock adjustments, expiry alerts, and FEFO allocation.
3. Prescription upload to private object storage and pharmacist approval workflow.
4. Cart/checkout and transactional order creation with server-side price calculation.
5. Payment provider integration and delivery status workflow.
6. Reporting, audit log, notifications, backups, monitoring, and automated tests.

"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Bell,
  CheckCircle2,
  ChevronLeft,
  FileText,
  LayoutDashboard,
  Menu,
  Pill,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Users,
  Wallet,
  Package,
  CalendarClock,
  TrendingUp,
  Truck,
  X,
  LogOut,
  RefreshCw,
} from "lucide-react";

type Product = {
  id: string;
  name: string;
  category: string;
  sku: string;
  buy: number | null;
  sell: number | null;
  stock: number;
  expiry: string;
  requiresPrescription: boolean;
};

type Batch = {
  id: string;
  productId: string;
  productName: string;
  number: string;
  expiry: string;
  buy: number;
  sell: number;
  quantity: number;
};

type Order = {
  id: string;
  customer: string;
  phone: string;
  address: string;
  date: string;
  total: number;
  status: string;
  payment: string;
};

type Prescription = {
  id: string;
  customer: string;
  date: string;
  status: string;
};

type Customer = {
  id: string;
  name: string;
  phone: string;
  orders: number;
};

type Metrics = {
  ordersToday: number;
  pendingOrders: number;
  awaitingPrescriptions: number;
  productsCount: number;
  lowStockBatches: number;
  expiringBatches: number;
  salesToday: number;
};

type AdminData = {
  metrics: Metrics;
  products: Product[];
  batches: Batch[];
  orders: Order[];
  prescriptions: Prescription[];
  customers: Customer[];
  categories: { id: string; name: string }[];
};

type ApiProduct = {
  id: string;
  nameAr: string;
  barcode?: string | null;
  category?: { nameAr: string } | null;
  requiresPrescription?: boolean;
  batches?: {
    id: string;
    batchNumber: string;
    expiryDate: string;
    purchasePrice: number | string;
    sellingPrice: number | string;
    quantityAvailable: number;
  }[];
};

type ApiOrder = {
  id: string;
  status: string;
  total: number | string;
  createdAt: string;
  customer?: { fullName?: string | null; phone?: string | null } | null;
  contactName?: string | null;
  contactPhone?: string | null;
  deliveryAddress?: string | null;
  items?: unknown[];
};

type ApiPrescription = {
  id: string;
  status: string;
  createdAt: string;
  customer?: { fullName?: string | null; phone?: string | null } | null;
};

type ApiCustomer = {
  id: string;
  fullName?: string | null;
  phone?: string | null;
  _count?: { orders: number };
};

const nav = [
  ["dashboard", "الرئيسية", LayoutDashboard],
  ["products", "الأدوية والمنتجات", Pill],
  ["inventory", "المخزون والدفعات", Boxes],
  ["orders", "الطلبات", ShoppingCart],
  ["prescriptions", "الروشتات الطبية", FileText],
  ["customers", "العملاء والمستخدمون", Users],
  ["reports", "التقارير", TrendingUp],
  ["settings", "الإعدادات", Settings],
] as const;

const orderLabels: Record<string, string> = {
  PENDING: "بانتظار المراجعة",
  CONFIRMED: "تم التأكيد",
  PROCESSING: "قيد التجهيز",
  READY: "جاهز",
  SHIPPED: "خرج للتوصيل",
  COMPLETED: "تم التوصيل",
  CANCELLED: "ملغي",
};

const rxLabels: Record<string, string> = {
  PENDING: "بانتظار المراجعة",
  UNDER_REVIEW: "قيد المراجعة",
  APPROVED: "تمت الموافقة",
  REJECTED: "مرفوضة",
};

const egp = (value: number | null) =>
  value === null ? "—" : `${value.toLocaleString("ar-EG")} ج.م`;

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend/${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "message" in payload
        ? Array.isArray(payload.message)
          ? payload.message.join("، ")
          : String(payload.message)
        : `فشل طلب الخادم (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

function numberValue(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function displayDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
}

async function loadAdminData(): Promise<AdminData> {
  const [dashboard, productsResponse, inventoryResponse, ordersResponse, rxResponse, customersResponse, categoriesResponse] =
    await Promise.all([
      apiRequest<{ metrics: Metrics }>("admin/dashboard"),
      apiRequest<ApiProduct[]>("products/admin"),
      apiRequest<Record<string, unknown>[]>("inventory/batches"),
      apiRequest<ApiOrder[]>("orders"),
      apiRequest<ApiPrescription[]>("prescriptions/queue"),
      apiRequest<ApiCustomer[]>("admin/customers"),
      apiRequest<{ id: string; nameAr: string }[]>("categories"),
    ]);

  const batches = inventoryResponse.map((batch) => {
    const product = batch.product as { id?: string; nameAr?: string } | undefined;
    return {
      id: String(batch.id),
      productId: String(batch.productId),
      productName: product?.nameAr ?? "دواء",
      number: String(batch.batchNumber ?? ""),
      expiry: String(batch.expiryDate ?? ""),
      buy: numberValue(batch.purchasePrice as number | string | null),
      sell: numberValue(batch.sellingPrice as number | string | null),
      quantity: numberValue(batch.quantityAvailable as number | string | null),
    };
  });

  return {
    metrics: {
      ordersToday: numberValue(dashboard.metrics.ordersToday),
      pendingOrders: numberValue(dashboard.metrics.pendingOrders),
      awaitingPrescriptions: numberValue(dashboard.metrics.awaitingPrescriptions),
      productsCount: numberValue(dashboard.metrics.productsCount),
      lowStockBatches: numberValue(dashboard.metrics.lowStockBatches),
      expiringBatches: numberValue(dashboard.metrics.expiringBatches),
      salesToday: numberValue(dashboard.metrics.salesToday),
    },
    products: productsResponse.map((product) => {
      const productBatches = product.batches ?? [];
      const available = productBatches.filter((batch) => batch.quantityAvailable > 0);
      return {
        id: product.id,
        name: product.nameAr,
        category: product.category?.nameAr ?? "غير مصنف",
        sku: product.barcode ?? "—",
        buy: available.length ? numberValue(available[0].purchasePrice) : null,
        sell: available.length ? numberValue(available[0].sellingPrice) : null,
        stock: productBatches.reduce(
          (sum, batch) => sum + numberValue(batch.quantityAvailable),
          0,
        ),
        expiry: available[0]?.expiryDate ?? "",
        requiresPrescription: product.requiresPrescription ?? false,
      };
    }),
    batches,
    orders: ordersResponse.map((order) => ({
      id: order.id,
      customer: order.customer?.fullName ?? order.contactName ?? "عميل",
      phone: order.customer?.phone ?? order.contactPhone ?? "—",
      address: order.deliveryAddress ?? "—",
      date: displayDate(order.createdAt),
      total: numberValue(order.total),
      status: order.status,
      payment: "عند الاستلام",
    })),
    prescriptions: rxResponse.map((prescription) => ({
      id: prescription.id,
      customer: prescription.customer?.fullName ?? "عميل",
      date: displayDate(prescription.createdAt),
      status: prescription.status,
    })),
    customers: customersResponse.map((customer) => ({
      id: customer.id,
      name: customer.fullName ?? "بدون اسم",
      phone: customer.phone ?? "—",
      orders: numberValue(customer._count?.orders),
    })),
    categories: categoriesResponse.map((category) => ({
      id: category.id,
      name: category.nameAr,
    })),
  };
}

export default function Home() {
  const [section, setSection] = useState("dashboard");
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<"product" | "batch" | null>(null);
  const [toast, setToast] = useState("");
  const [api, setApi] = useState("جارٍ الفحص");
  const [data, setData] = useState<AdminData | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    categoryId: "",
    sku: "",
    buy: "",
    sell: "",
    stock: "0",
    expiry: "",
    requiresPrescription: false,
  });
  const [batch, setBatch] = useState({
    productId: "",
    number: "",
    expiry: "",
    buy: "",
    sell: "",
    quantity: "",
  });

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const nextData = await loadAdminData();
      setData(nextData);
      setApi("متصل — بيانات فعلية");
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "تعذر تحميل بيانات الإدارة.";
      setError(message);
      setApi("تعذر الاتصال بالـ Backend");
      if (cause instanceof ApiError && cause.status === 401) {
        setAuthenticated(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const response = await fetch("/api/session", { cache: "no-store" });
        const session = (await response.json()) as {
          configured: boolean;
          authenticated: boolean;
        };
        if (!active) return;
        setApi(
          session.configured
            ? "جاهز للتحقق من الاتصال"
            : "API_URL غير مهيأ على الخادم",
        );
        if (session.authenticated) {
          setAuthenticated(true);
          await refreshData();
        }
      } catch {
        if (active) {
          setApi("تعذر فحص اتصال الـ Backend");
          setError("تعذر فحص جلسة لوحة الإدارة.");
        }
      } finally {
        if (active) setSessionReady(true);
      }
    }
    void checkSession();
    return () => {
      active = false;
    };
  }, [refreshData]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginBusy(true);
    setError("");
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(result.message ?? "تعذر تسجيل الدخول.");
      }
      setAuthenticated(true);
      setPassword("");
      await refreshData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الدخول.");
    } finally {
      setLoginBusy(false);
      setSessionReady(true);
    }
  };

  const logout = async () => {
    await fetch("/api/session", { method: "DELETE" });
    setAuthenticated(false);
    setData(null);
    setPassword("");
    setError("");
    setApi("تم تسجيل الخروج");
  };

  const filteredProducts = useMemo(() => {
    const products = data?.products ?? [];
    const term = query.trim().toLowerCase();
    return products.filter((product) =>
      `${product.name} ${product.sku} ${product.category}`.toLowerCase().includes(term),
    );
  }, [data?.products, query]);
  const filteredOrders = useMemo(() => {
    const orders = data?.orders ?? [];
    const term = query.trim().toLowerCase();
    return orders.filter((order) =>
      `${order.id} ${order.customer} ${order.phone} ${order.address} ${order.status}`.toLowerCase().includes(term),
    );
  }, [data?.orders, query]);

  const addProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const quantity = Number(form.stock);
    if (quantity > 0 && (!form.buy || !form.sell || !form.expiry)) {
      notify("أدخل أسعار الدفعة وتاريخ صلاحيتها.");
      return;
    }
    try {
      const product = await apiRequest<{ id: string }>("products", {
        method: "POST",
        body: JSON.stringify({
          nameAr: form.name.trim(),
          ...(form.categoryId ? { categoryId: form.categoryId } : {}),
          ...(form.sku.trim() ? { barcode: form.sku.trim() } : {}),
          requiresPrescription: form.requiresPrescription,
        }),
      });
      if (quantity > 0) {
        await apiRequest("inventory/batches", {
          method: "POST",
          body: JSON.stringify({
            productId: product.id,
            batchNumber: `OPENING-${Date.now()}`,
            expiryDate: form.expiry,
            purchasePrice: Number(form.buy),
            sellingPrice: Number(form.sell),
            quantity,
          }),
        });
      }
      setModal(null);
      setForm({
        name: "",
        categoryId: "",
        sku: "",
        buy: "",
        sell: "",
        stock: "0",
        expiry: "",
        requiresPrescription: false,
      });
      await refreshData();
      notify("تم حفظ المنتج في قاعدة البيانات.");
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "تعذر حفظ المنتج.";
      setError(message);
      notify(`تعذر الحفظ: ${message}`);
      await refreshData();
    }
  };

  const addBatch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await apiRequest("inventory/batches", {
        method: "POST",
        body: JSON.stringify({
          productId: batch.productId,
          batchNumber: batch.number.trim(),
          expiryDate: batch.expiry,
          purchasePrice: Number(batch.buy),
          sellingPrice: Number(batch.sell),
          quantity: Number(batch.quantity),
        }),
      });
      setModal(null);
      setBatch({
        productId: "",
        number: "",
        expiry: "",
        buy: "",
        sell: "",
        quantity: "",
      });
      await refreshData();
      notify("تمت إضافة الدفعة إلى قاعدة البيانات.");
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "تعذر إضافة الدفعة.";
      setError(message);
      notify(`تعذر الحفظ: ${message}`);
    }
  };

  const importCatalog = async (file: File, source: "EDA" | "SUPPLIER") => {
    if (file.size > 2_000_000) {
      notify("حجم ملف CSV يجب ألا يتجاوز 2 ميجابايت.");
      return;
    }
    try {
      const csv = await file.text();
      const result = await apiRequest<{ created: number; updated: number; rows: number }>(
        "catalog/import",
        { method: "POST", body: JSON.stringify({ source, csv }) },
      );
      await refreshData();
      notify(`تم استيراد ${result.rows} صفًا: ${result.created} جديد و${result.updated} محدّث.`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "تعذر استيراد ملف الكتالوج.";
      setError(message);
      notify(`فشل الاستيراد: ${message}`);
    }
  };

  const updateOrder = async (id: string, status: string) => {
    try {
      await apiRequest(`orders/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await refreshData();
      notify("تم تحديث حالة الطلب.");
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "تعذر تحديث الطلب.";
      setError(message);
      notify(`تعذر التحديث: ${message}`);
      await refreshData();
    }
  };

  const reviewPrescription = async (id: string, approved: boolean) => {
    try {
      await apiRequest(`prescriptions/${encodeURIComponent(id)}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision: approved ? "APPROVED" : "REJECTED",
        }),
      });
      await refreshData();
      notify("تم تسجيل مراجعة الروشتة.");
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "تعذر مراجعة الروشتة.";
      setError(message);
      notify(`تعذر التحديث: ${message}`);
      await refreshData();
    }
  };

  if (!sessionReady) {
    return <div className="loading">جارٍ التحقق من إعدادات لوحة الإدارة...</div>;
  }

  if (!authenticated) {
    return (
      <LoginScreen
        api={api}
        email={email}
        password={password}
        error={error}
        busy={loginBusy}
        setEmail={setEmail}
        setPassword={setPassword}
        submit={login}
      />
    );
  }

  if (!data) {
    return (
      <div className="login-shell">
        <section className="card login-card">
          <h1>لوحة إدارة صيدلية د. صالح صبري</h1>
          <p className="hint">{loading ? "جارٍ تحميل البيانات الفعلية..." : error}</p>
          <div className="actions">
            <button className="primary" onClick={() => void refreshData()}>
              <RefreshCw size={14} /> إعادة المحاولة
            </button>
            <button className="secondary" onClick={() => void logout()}>
              تسجيل الخروج
            </button>
          </div>
        </section>
      </div>
    );
  }

  const title = nav.find((item) => item[0] === section)?.[1] ?? "الرئيسية";

  return (
    <div className="shell">
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <div className="brand">
          <div className="logo"><Pill /></div>
          <div><b>DR saleh sabry</b><small>نظام إدارة الصيدلية</small></div>
        </div>
        <div className="navlabel">القائمة الرئيسية</div>
        <nav className="nav">
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              className={section === id ? "active" : ""}
              onClick={() => {
                setSection(id);
                setMenu(false);
                setQuery("");
              }}
            >
              <Icon size={16} /> {label}
              {section === id && <ChevronLeft size={14} style={{ marginRight: "auto" }} />}
            </button>
          ))}
        </nav>
        <div className="sidefoot">حالة النظام<br /><b>{api}</b></div>
      </aside>

      <main className="main">
        <header className="top">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button className="secondary mobile" onClick={() => setMenu(!menu)}>
              <Menu size={17} />
            </button>
            <div><h1>{title}</h1><p>بيانات مباشرة من خدمة الصيدلية</p></div>
          </div>
          <div className="user">
            <button
              className="secondary"
              onClick={() =>
                notify(`${data.metrics.awaitingPrescriptions} روشتة بانتظار المراجعة`)
              }
              aria-label="الإشعارات"
            >
              <Bell size={15} />
            </button>
            <div className="avatar">م</div>
            <span>مدير النظام</span>
            <button className="secondary" onClick={() => void logout()} aria-label="تسجيل الخروج">
              <LogOut size={15} />
            </button>
          </div>
        </header>

        {error && <div className="error-banner" role="alert">{error}</div>}
        {loading && <div className="loading-inline">جارٍ تحديث البيانات...</div>}

        {section === "dashboard" && (
          <Dashboard data={data} go={setSection} />
        )}
        {section === "products" && (
          <Products
            rows={filteredProducts}
            query={query}
            setQuery={setQuery}
            add={() => setModal("product")}
            importCsv={importCatalog}
          />
        )}
        {section === "inventory" && (
          <Inventory
            rows={data.batches}
            query={query}
            setQuery={setQuery}
            add={() => setModal("batch")}
          />
        )}
        {section === "orders" && (
          <Orders
            rows={filteredOrders}
            query={query}
            setQuery={setQuery}
            change={updateOrder}
          />
        )}
        {section === "prescriptions" && (
          <Prescriptions rows={data.prescriptions} review={reviewPrescription} />
        )}
        {section === "customers" && <Customers rows={data.customers} />}
        {section === "reports" && <Reports metrics={data.metrics} />}
        {section === "settings" && (
          <SettingsPage api={api} refresh={() => void refreshData()} />
        )}
      </main>

      {modal && (
        <div
          className="modalbg"
          onClick={(event) => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <div className="modal">
            <div className="modalhead">
              <h3>{modal === "product" ? "إضافة دواء أو منتج" : "إضافة دفعة مخزون"}</h3>
              <button className="secondary" onClick={() => setModal(null)} aria-label="إغلاق">
                <X size={15} />
              </button>
            </div>
            {modal === "product" ? (
              <form onSubmit={addProduct}>
                <Field label="اسم الدواء">
                  <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </Field>
                <div className="formgrid">
                  <Field label="القسم">
                    <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
                      <option value="">بدون قسم</option>
                      {data.categories.map((category) => (
                        <option value={category.id} key={category.id}>{category.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="الباركود">
                    <input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
                  </Field>
                  <Field label="الكمية الافتتاحية">
                    <input type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} />
                  </Field>
                  <Field label="سعر الشراء (للدفعة)">
                    <input type="number" min="0" step=".01" value={form.buy} onChange={(event) => setForm({ ...form, buy: event.target.value })} />
                  </Field>
                  <Field label="سعر البيع (للدفعة)">
                    <input type="number" min="0" step=".01" value={form.sell} onChange={(event) => setForm({ ...form, sell: event.target.value })} />
                  </Field>
                  <Field label="تاريخ الصلاحية">
                    <input type="date" min={new Date().toISOString().slice(0, 10)} value={form.expiry} onChange={(event) => setForm({ ...form, expiry: event.target.value })} />
                  </Field>
                </div>
                <label className="checkbox-field">
                  <input type="checkbox" checked={form.requiresPrescription} onChange={(event) => setForm({ ...form, requiresPrescription: event.target.checked })} />
                  يتطلب روشتة طبية
                </label>
                <div className="actions">
                  <button className="primary">حفظ في قاعدة البيانات</button>
                  <button type="button" className="secondary" onClick={() => setModal(null)}>إلغاء</button>
                </div>
              </form>
            ) : (
              <form onSubmit={addBatch}>
                <Field label="الدواء">
                  <select required value={batch.productId} onChange={(event) => setBatch({ ...batch, productId: event.target.value })}>
                    <option value="">اختر الدواء</option>
                    {data.products.map((product) => (
                      <option value={product.id} key={product.id}>{product.name}</option>
                    ))}
                  </select>
                </Field>
                <div className="formgrid">
                  <Field label="رقم التشغيلة">
                    <input required value={batch.number} onChange={(event) => setBatch({ ...batch, number: event.target.value })} />
                  </Field>
                  <Field label="تاريخ الصلاحية">
                    <input required type="date" min={new Date().toISOString().slice(0, 10)} value={batch.expiry} onChange={(event) => setBatch({ ...batch, expiry: event.target.value })} />
                  </Field>
                  <Field label="سعر الشراء">
                    <input required type="number" min="0" step=".01" value={batch.buy} onChange={(event) => setBatch({ ...batch, buy: event.target.value })} />
                  </Field>
                  <Field label="سعر البيع">
                    <input required type="number" min="0" step=".01" value={batch.sell} onChange={(event) => setBatch({ ...batch, sell: event.target.value })} />
                  </Field>
                  <Field label="الكمية المضافة">
                    <input required type="number" min="1" step="1" value={batch.quantity} onChange={(event) => setBatch({ ...batch, quantity: event.target.value })} />
                  </Field>
                </div>
                <div className="actions">
                  <button className="primary">إضافة الدفعة</button>
                  <button type="button" className="secondary" onClick={() => setModal(null)}>إلغاء</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function LoginScreen({
  api,
  email,
  password,
  error,
  busy,
  setEmail,
  setPassword,
  submit,
}: {
  api: string;
  email: string;
  password: string;
  error: string;
  busy: boolean;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="login-shell">
      <form className="card login-card" onSubmit={submit}>
        <div className="brand login-brand">
          <div className="logo"><Pill /></div>
          <div><b>DR saleh sabry</b><small>دخول الإدارة</small></div>
        </div>
        <p className="hint">تصفح وإدارة بيانات الصيدلية الحقيقية.</p>
        <Field label="البريد الإلكتروني">
          <input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="كلمة المرور">
          <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary login-button" disabled={busy}>
          {busy ? "جارٍ التحقق..." : "تسجيل الدخول"}
        </button>
        <p className="hint">حالة الاتصال: {api}</p>
        <p className="hint">يُسمح لحسابات الإدارة فقط.</p>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="field"><label>{label}</label>{children}</div>;
}

function Stat({
  title,
  value,
  note,
  icon,
}: {
  title: string;
  value: string;
  note: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="card stat">
      <div className="stathead"><span>{title}</span><span className="ico">{icon}</span></div>
      <div className="value">{value}</div>
      <div className="hint">{note}</div>
    </div>
  );
}

function Dashboard({ data, go }: { data: AdminData; go: (section: string) => void }) {
  const lowStock = data.products.filter((product) => product.stock > 0 && product.stock <= 5).length;
  const emptyStock = data.products.filter((product) => product.stock === 0).length;
  const latest = [...data.orders].slice(0, 5);
  return (
    <>
      <div className="stats">
        <Stat title="مبيعات اليوم" value={egp(data.metrics.salesToday)} note="من قاعدة البيانات" icon={<Wallet size={17} />} />
        <Stat title="طلبات اليوم" value={String(data.metrics.ordersToday)} note="كل الطلبات المسجلة اليوم" icon={<ShoppingCart size={17} />} />
        <Stat title="المنتجات النشطة" value={String(data.metrics.productsCount)} note="في الكتالوج" icon={<Package size={17} />} />
        <Stat title="روشتات تنتظر المراجعة" value={String(data.metrics.awaitingPrescriptions)} note="تحتاج قرار الصيدلي" icon={<FileText size={17} />} />
      </div>
      <div className="middle">
        <section className="card panel">
          <div className="panelhead"><div><h3>مؤشرات المتابعة</h3><p>أرقام مباشرة من الـ Backend</p></div><CheckCircle2 size={17} /></div>
          <div className="alerts">
            <div className="alert"><i><Boxes size={15} /></i><div><b>{data.metrics.pendingOrders} طلبات قيد المتابعة</b><span>الطلبات التي لم تُغلق بعد</span></div></div>
            <div className="alert"><i><AlertTriangle size={15} /></i><div><b>{data.metrics.lowStockBatches} دفعات منخفضة المخزون</b><span>{lowStock + emptyStock} منتج منخفض أو نافد حسب إجمالي الرصيد</span></div></div>
            <div className="alert"><i><CalendarClock size={15} /></i><div><b>{data.metrics.expiringBatches} دفعات تقترب من انتهاء الصلاحية</b><span>خلال 30 يومًا</span></div></div>
            <div className="alert"><i><Truck size={15} /></i><div><b>{data.orders.filter((order) => order.status === "PROCESSING" || order.status === "SHIPPED").length} طلبات قيد التجهيز أو التوصيل</b><span>راجع قائمة الطلبات</span></div></div>
          </div>
        </section>
        <section className="card panel">
          <div className="panelhead"><div><h3>اختصارات</h3><p>إدارة البيانات الحية</p></div><RefreshCw size={16} /></div>
          <div className="alerts">
            <button className="secondary" onClick={() => go("orders")}>فتح الطلبات</button>
            <button className="secondary" onClick={() => go("prescriptions")}>مراجعة الروشتات</button>
            <button className="secondary" onClick={() => go("inventory")}>فحص الدفعات</button>
          </div>
        </section>
      </div>
      <section className="card tablecard">
        <div className="panelhead"><div><h3>أحدث الطلبات</h3><p>طلبات حقيقية من قاعدة البيانات</p></div><button className="secondary" onClick={() => go("orders")}>عرض الكل ←</button></div>
        <OrderTable rows={latest} />
      </section>
    </>
  );
}

function SearchBox({
  value,
  change,
  placeholder,
}: {
  value: string;
  change: (value: string) => void;
  placeholder: string;
}) {
  return <div className="search"><Search size={15} /><input value={value} onChange={(event) => change(event.target.value)} placeholder={placeholder} /></div>;
}

function Products({
  rows,
  query,
  setQuery,
  add,
  importCsv,
}: {
  rows: Product[];
  query: string;
  setQuery: (value: string) => void;
  add: () => void;
  importCsv: (file: File, source: "EDA" | "SUPPLIER") => Promise<void>;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<"EDA" | "SUPPLIER">("EDA");
  const [importing, setImporting] = useState(false);

  const selectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await importCsv(file, source);
    } finally {
      input.value = "";
      setImporting(false);
    }
  };

  return (
    <section className="card tablecard">
      <div className="toolbar">
        <SearchBox value={query} change={setQuery} placeholder="ابحث باسم الدواء أو الباركود" />
        <select
          aria-label="مصدر بيانات ملف المنتجات"
          value={source}
          onChange={(event) => setSource(event.target.value as "EDA" | "SUPPLIER")}
        >
          <option value="EDA">هيئة الدواء المصرية (EDA)</option>
          <option value="SUPPLIER">مورد</option>
        </select>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          aria-label="ملف CSV للكتالوج"
          style={{ display: "none" }}
          onChange={selectFile}
        />
        <button
          className="secondary"
          disabled={importing}
          onClick={() => fileInput.current?.click()}
        >
          <Package size={14} /> {importing ? "جارٍ الاستيراد..." : "استيراد CSV"}
        </button>
        <a className="secondary" href="/catalog-import-template.csv" download>
          تحميل نموذج CSV
        </a>
        <button className="primary" onClick={add}><Plus size={14} /> إضافة دواء</button>
      </div>
      <div className="panelhead"><div><h3>الأدوية والمنتجات</h3><p>الأسعار المعروضة من الدفعات؛ يحدّث السعر الرسمي عند الاستيراد من EDA فقط.</p></div><span className="badge">{rows.length} منتجات</span></div>
      <div style={{ overflowX: "auto" }}>
        <table><thead><tr><th>اسم المنتج</th><th>الباركود</th><th>القسم</th><th>سعر الشراء</th><th>سعر البيع</th><th>المخزون</th><th>الحالة</th></tr></thead>
          <tbody>{rows.map((product) => <tr key={product.id}><td><b>{product.name}</b>{product.requiresPrescription && <span className="sub">يتطلب روشتة</span>}</td><td>{product.sku}</td><td>{product.category}</td><td>{egp(product.buy)}</td><td><b>{egp(product.sell)}</b></td><td>{product.stock}</td><td><span className={`badge ${product.stock <= 5 ? "warn" : ""}`}>{product.stock <= 0 ? "غير متوفر" : product.stock <= 5 ? "مخزون منخفض" : "متوفر"}</span></td></tr>)}</tbody>
        </table>
        {!rows.length && <div className="hint">لا توجد منتجات مسجلة.</div>}
      </div>
    </section>
  );
}

function Inventory({
  rows,
  query,
  setQuery,
  add,
}: {
  rows: Batch[];
  query: string;
  setQuery: (value: string) => void;
  add: () => void;
}) {
  const [tab, setTab] = useState("all");
  const filtered = rows.filter((batch) => {
    const matches = `${batch.productName} ${batch.number}`.toLowerCase().includes(query.trim().toLowerCase());
    const remaining = new Date(batch.expiry).getTime() - Date.now();
    return matches &&
      (tab === "all" ||
        (tab === "low" && batch.quantity <= 5) ||
        (tab === "expiry" && remaining >= 0 && remaining < 30 * 86400000));
  });
  return (
    <section className="card tablecard">
      <div className="toolbar"><SearchBox value={query} change={setQuery} placeholder="ابحث في الدفعات" /><button className="primary" onClick={add}><Plus size={14} /> إضافة دفعة</button></div>
      <div className="toolbar">{[["all", "كل الدفعات"], ["low", "مخزون منخفض"], ["expiry", "قرب انتهاء الصلاحية"]].map(([value, label]) => <button key={value} className={tab === value ? "primary" : "secondary"} onClick={() => setTab(value)}>{label}</button>)}</div>
      <div style={{ overflowX: "auto" }}>
        <table><thead><tr><th>الدواء</th><th>رقم التشغيلة</th><th>تاريخ الصلاحية</th><th>سعر الشراء</th><th>سعر البيع</th><th>الكمية</th></tr></thead>
          <tbody>{filtered.map((batch) => <tr key={batch.id}><td><b>{batch.productName}</b></td><td>{batch.number}</td><td>{displayDate(batch.expiry)}</td><td>{egp(batch.buy)}</td><td>{egp(batch.sell)}</td><td>{batch.quantity}</td></tr>)}</tbody>
        </table>
        {!filtered.length && <div className="hint">لا توجد دفعات مطابقة.</div>}
      </div>
    </section>
  );
}

function Orders({
  rows,
  query,
  setQuery,
  change,
}: {
  rows: Order[];
  query: string;
  setQuery: (value: string) => void;
  change: (id: string, status: string) => void;
}) {
  return <section className="card tablecard"><div className="toolbar"><SearchBox value={query} change={setQuery} placeholder="ابحث برقم الطلب أو العميل" /></div><div className="panelhead"><div><h3>إدارة الطلبات</h3><p>الطلبات الواردة من العملاء</p></div><span className="badge">{rows.length} طلبات</span></div><OrderTable rows={rows} change={change} /></section>;
}

function OrderTable({ rows, change }: { rows: Order[]; change?: (id: string, status: string) => void }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الهاتف</th><th>عنوان التوصيل</th><th>التاريخ</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th>{change && <th>تحديث</th>}</tr></thead>
        <tbody>{rows.map((order) => <tr key={order.id}><td><b>{order.id.slice(0, 8)}</b></td><td>{order.customer}</td><td>{order.phone || "—"}</td><td>{order.address || "—"}</td><td>{order.date}</td><td><b>{egp(order.total)}</b></td><td>{order.payment}</td><td><span className={`badge ${order.status === "CANCELLED" ? "red" : order.status === "PENDING" ? "warn" : ""}`}>{orderLabels[order.status] ?? order.status}</span></td>{change && <td><select aria-label="تحديث حالة الطلب" value="" onChange={(event) => { if (event.target.value) change(order.id, event.target.value); }} disabled={!orderChoices[order.status]?.length}><option value="">{orderLabels[order.status] ?? "الحالة"}</option>{(orderChoices[order.status] ?? []).map((status) => <option value={status} key={status}>{orderLabels[status]}</option>)}</select></td>}</tr>)}</tbody>
      </table>
      {!rows.length && <p className="hint">لا توجد طلبات.</p>}
    </div>
  );
}

const orderChoices: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY", "CANCELLED"],
  READY: ["SHIPPED", "COMPLETED"],
  SHIPPED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

function Prescriptions({
  rows,
  review,
}: {
  rows: Prescription[];
  review: (id: string, approved: boolean) => void;
}) {
  return <section className="card tablecard"><div className="panelhead"><div><h3>مراجعة الروشتات</h3><p>الوصفات التي تنتظر قرار الصيدلي</p></div><span className="badge warn">{rows.length} تنتظر</span></div><div style={{ overflowX: "auto" }}><table><thead><tr><th>رقم الروشتة</th><th>العميل</th><th>تاريخ الرفع</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{rows.map((prescription) => <tr key={prescription.id}><td><b>{prescription.id.slice(0, 8)}</b></td><td>{prescription.customer}</td><td>{prescription.date}</td><td><span className="badge warn">{rxLabels[prescription.status] ?? prescription.status}</span></td><td><button className="primary" onClick={() => review(prescription.id, true)}><CheckCircle2 size={12} /> موافقة</button> <button className="secondary" onClick={() => review(prescription.id, false)}>رفض</button></td></tr>)}</tbody></table>{!rows.length && <p className="hint">لا توجد روشتات تنتظر المراجعة.</p>}</div><p className="hint">اعتماد الوصفات قرار مهني للصيدلي المختص.</p></section>;
}

function Customers({ rows }: { rows: Customer[] }) {
  return <section className="card tablecard"><div className="panelhead"><div><h3>العملاء</h3><p>حسابات العملاء المسجلة</p></div></div><div style={{ overflowX: "auto" }}><table><thead><tr><th>الاسم</th><th>رقم الهاتف</th><th>عدد الطلبات</th></tr></thead><tbody>{rows.map((customer) => <tr key={customer.id}><td>{customer.name}</td><td>{customer.phone}</td><td>{customer.orders}</td></tr>)}</tbody></table>{!rows.length && <p className="hint">لا توجد حسابات عملاء مسجلة.</p>}</div></section>;
}

function Reports({ metrics }: { metrics: Metrics }) {
  return <div className="card panel"><h3>تقارير اليوم</h3><p className="hint">المؤشرات التالية محسوبة من قاعدة البيانات؛ لا توجد بيانات تجريبية.</p><div className="stats"><Stat title="مبيعات اليوم" value={egp(metrics.salesToday)} note="طلبات غير ملغاة" icon={<Wallet size={16} />} /><Stat title="عدد الطلبات" value={String(metrics.ordersToday)} note="اليوم" icon={<ShoppingCart size={16} />} /><Stat title="طلبات قيد المتابعة" value={String(metrics.pendingOrders)} note="حاليًا" icon={<Truck size={16} />} /><Stat title="المنتجات النشطة" value={String(metrics.productsCount)} note="في الكتالوج" icon={<Package size={16} />} /></div></div>;
}

function SettingsPage({ api, refresh }: { api: string; refresh: () => void }) {
  return <div className="middle"><section className="card panel"><h3>هوية الصيدلية</h3><Field label="اسم الصيدلية"><input readOnly value="DR saleh sabry" /></Field><Field label="اللغة"><input readOnly value="العربية" /></Field><Field label="العملة"><input readOnly value="الجنيه المصري EGP" /></Field></section><section className="card panel"><h3>اتصال Backend API</h3><p className="hint">المتغير الخادمي: API_URL</p><span className={`badge ${api.includes("متصل") ? "" : "warn"}`}>{api}</span><p className="hint">رموز الدخول محفوظة في HttpOnly cookies ولا تُرسل إلى JavaScript في المتصفح.</p><button className="secondary" onClick={refresh}><RefreshCw size={14} /> تحديث البيانات</button></section></div>;
}
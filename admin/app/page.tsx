"use client";

<<<<<<< HEAD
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
      `${order.id} ${order.customer} ${order.status}`.toLowerCase().includes(term),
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
      <table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>التاريخ</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th>{change && <th>تحديث</th>}</tr></thead>
        <tbody>{rows.map((order) => <tr key={order.id}><td><b>{order.id.slice(0, 8)}</b></td><td>{order.customer}</td><td>{order.date}</td><td><b>{egp(order.total)}</b></td><td>{order.payment}</td><td><span className={`badge ${order.status === "CANCELLED" ? "red" : order.status === "PENDING" ? "warn" : ""}`}>{orderLabels[order.status] ?? order.status}</span></td>{change && <td><select aria-label="تحديث حالة الطلب" value="" onChange={(event) => { if (event.target.value) change(order.id, event.target.value); }} disabled={!orderChoices[order.status]?.length}><option value="">{orderLabels[order.status] ?? "الحالة"}</option>{(orderChoices[order.status] ?? []).map((status) => <option value={status} key={status}>{orderLabels[status]}</option>)}</select></td>}</tr>)}</tbody>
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
=======
type Product={id:number;name:string;category:string;sku:string;buy:number;sell:number;stock:number;expiry:string};
type Order={id:string;customer:string;phone:string;address:string;date:string;total:number;status:string;payment:string};
type ApiOrder={id:string;customer?:{fullName?:string|null;phone?:string|null};customerNote?:string|null;createdAt:string;total:string|number;status:string};
type Rx={id:string;customer:string;date:string;status:string};
const seedProducts:Product[]=[
{id:1,name:"بانادول اكسترا",category:"مسكنات",sku:"MED-001",buy:32,sell:45,stock:84,expiry:"2027-08-15"},
{id:2,name:"كونجستال",category:"أدوية البرد",sku:"MED-002",buy:25,sell:36,stock:12,expiry:"2027-02-10"},
{id:3,name:"فيتامين سي",category:"فيتامينات",sku:"MED-003",buy:49,sell:68,stock:56,expiry:"2028-01-20"},
{id:4,name:"أوميبرازول 20 مجم",category:"الجهاز الهضمي",sku:"MED-004",buy:38,sell:52,stock:4,expiry:"2026-12-28"},
{id:5,name:"كريم بانثينول",category:"العناية بالبشرة",sku:"MED-005",buy:70,sell:95,stock:31,expiry:"2027-11-05"}];
const seedRx:Rx[]=[
{id:"RX-204",customer:"منى السيد",date:"اليوم 10:18 ص",status:"بانتظار المراجعة"},
{id:"RX-203",customer:"كريم عادل",date:"اليوم 09:40 ص",status:"بانتظار المراجعة"},
{id:"RX-202",customer:"سلمى أحمد",date:"أمس 06:15 م",status:"تمت الموافقة"}];
const nav=[["dashboard","الرئيسية",LayoutDashboard],["products","الأدوية والمنتجات",Pill],["inventory","المخزون والدفعات",Boxes],["orders","الطلبات",ShoppingCart],["prescriptions","الروشتات الطبية",FileText],["customers","العملاء والمستخدمون",Users],["reports","التقارير",TrendingUp],["settings","الإعدادات",Settings]] as const;
const egp=(n:number)=>`${n.toLocaleString("ar-EG")} ج.م`;
const badge=(s:string)=>s.includes("تم")||s==="متوفر"||s==="مدفوع"?"":s.includes("مراجعة")||s.includes("منخفض")?"warn":"blue";

export default function Home(){
 const [section,setSection]=useState("dashboard"),[menu,setMenu]=useState(false),[products,setProducts]=useState(seedProducts),[orders,setOrders]=useState<Order[]>([]),[rx,setRx]=useState(seedRx),[query,setQuery]=useState(""),[modal,setModal]=useState<"product"|"batch"|null>(null),[toast,setToast]=useState(""),[api,setApi]=useState("جارٍ الفحص"),[accessToken,setAccessToken]=useState(""),[authReady,setAuthReady]=useState(false),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[loginBusy,setLoginBusy]=useState(false);
 const [form,setForm]=useState({name:"",category:"أدوية عامة",sku:"",buy:"",sell:"",stock:"",expiry:""});
 const [batch,setBatch]=useState({id:"1",number:"",expiry:"",buy:"",sell:"",qty:""});
 const apiUrl=(process.env.NEXT_PUBLIC_API_URL||"").replace(/\/api\/v1\/?$/,"").replace(/\/+$/,"");
 useEffect(()=>{setAccessToken(sessionStorage.getItem("adminAccessToken")||"");setAuthReady(true);},[]);
 useEffect(()=>{if(!apiUrl){setApi("API غير مهيأ");return;}if(!accessToken){fetch(`${apiUrl}/api/v1/health`).then(r=>setApi(r.ok?"متصل بالـ Backend":"تعذر الاتصال")).catch(()=>setApi("تعذر الاتصال"));return;}fetch(`${apiUrl}/api/v1/orders`,{headers:{Authorization:`Bearer ${accessToken}`}}).then(async r=>{if(!r.ok){if(r.status===401){sessionStorage.removeItem("adminAccessToken");setAccessToken("");}throw new Error("تعذر تحميل الطلبات");}const data:ApiOrder[]=await r.json();setOrders(data.map(o=>{const note=o.customerNote||"";return{id:o.id,customer:note.match(/اسم العميل:\s*(.+?)(?:\r?\n|$)/)?.[1]||o.customer?.fullName||"عميل",phone:note.match(/رقم الهاتف:\s*(.+?)(?:\r?\n|$)/)?.[1]||o.customer?.phone||"",address:note.match(/عنوان التوصيل:\s*([\s\S]*)/)?.[1]||note,date:new Date(o.createdAt).toLocaleString("ar-EG"),total:Number(o.total),status:o.status,payment:"عند الاستلام"};}));setApi("متصل بالـ Backend");}).catch(()=>setApi("تعذر تحميل الطلبات"));},[accessToken,apiUrl]);
 const notify=(s:string)=>{setToast(s);window.setTimeout(()=>setToast(""),2400)};
 const filtered=useMemo(()=>products.filter(p=>(p.name+p.sku+p.category).includes(query)),[products,query]);
 const filteredOrders=useMemo(()=>orders.filter(o=>(o.id+o.customer+o.phone+o.status).includes(query)),[orders,query]);
 const title=nav.find(x=>x[0]===section)?.[1]||"الرئيسية";
 function addProduct(e:React.FormEvent){e.preventDefault();setProducts(p=>[{id:Math.max(0,...p.map(x=>x.id))+1,name:form.name,category:form.category,sku:form.sku||"MED-"+Date.now().toString().slice(-4),buy:+form.buy,sell:+form.sell,stock:+form.stock,expiry:form.expiry||"2027-12-31"},...p]);setModal(null);setForm({name:"",category:"أدوية عامة",sku:"",buy:"",sell:"",stock:"",expiry:""});notify("تمت الإضافة في بيانات العرض التجريبي");}
 function addBatch(e:React.FormEvent){e.preventDefault();setProducts(ps=>ps.map(p=>p.id===+batch.id?{...p,stock:p.stock+(+batch.qty),buy:+batch.buy,sell:+batch.sell,expiry:batch.expiry}:p));setModal(null);notify("تم تحديث المخزون في بيانات العرض التجريبي");}
 function statusRx(id:string,ok:boolean){setRx(a=>a.map(x=>x.id===id?{...x,status:ok?"تمت الموافقة":"مرفوضة"}:x));notify("تم تحديث الحالة في العرض التجريبي");}
 async function login(e:React.FormEvent){e.preventDefault();if(!apiUrl){notify("عنوان API غير مهيأ");return;}setLoginBusy(true);try{const response=await fetch(`${apiUrl}/api/v1/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const data=await response.json();if(!response.ok||!data.accessToken)throw new Error(data.message||"بيانات الدخول غير صحيحة");if(!["ADMIN","PHARMACIST"].includes(data.user?.role))throw new Error("هذه الصفحة مخصصة لفريق الصيدلية");sessionStorage.setItem("adminAccessToken",data.accessToken);setAccessToken(data.accessToken);setPassword("");}catch(error){notify(error instanceof Error?error.message:"تعذر تسجيل الدخول");}finally{setLoginBusy(false);}}
 async function statusOrder(id:string,s:string){try{const response=await fetch(`${apiUrl}/api/v1/orders/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${accessToken}`},body:JSON.stringify({status:s})});if(!response.ok){const data=await response.json();throw new Error(data.message||"تعذر تحديث حالة الطلب");}const updated=await response.json();setOrders(rows=>rows.map(order=>order.id===id?{...order,status:updated.status}:order));notify("تم تحديث حالة الطلب");}catch(error){notify(error instanceof Error?error.message:"تعذر تحديث الطلب");}}
 if(!authReady)return <div className="shell" style={{display:"grid",placeItems:"center"}}>جارٍ التحقق...</div>;
 if(!accessToken)return <div className="shell" style={{display:"grid",placeItems:"center",padding:20}}><form className="card" onSubmit={login} style={{width:"min(420px,100%)",padding:28}}><div className="brand"><div className="logo"><Pill/></div><div><b>DR saleh sabry</b><small>تسجيل دخول فريق الصيدلية</small></div></div><Field label="البريد الإلكتروني"><input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></Field><Field label="كلمة المرور"><input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></Field><button className="primary" disabled={loginBusy} style={{width:"100%",justifyContent:"center"}}>{loginBusy?"جارٍ الدخول...":"تسجيل الدخول"}</button></form>{toast&&<div className="toast">{toast}</div>}</div>;
 return <div className="shell">
 <aside className={`sidebar ${menu?"open":""}`}><div className="brand"><div className="logo"><Pill/></div><div><b>DR saleh sabry</b><small>نظام إدارة الصيدلية</small></div></div><div className="navlabel">القائمة الرئيسية</div><nav className="nav">{nav.map(([id,label,Icon])=><button key={id} className={section===id?"active":""} onClick={()=>{setSection(id);setMenu(false);setQuery("");}}><Icon size={16}/>{label}{section===id&&<ChevronLeft size={14} style={{marginRight:"auto"}}/>}</button>)}</nav><div className="sidefoot">حالة النظام<br/><b>{api}</b></div></aside>
 <main className="main"><header className="top"><div style={{display:"flex",alignItems:"center",gap:10}}><button className="secondary mobile" onClick={()=>setMenu(!menu)}><Menu size={17}/></button><div><h1>{title}</h1><p>مرحبًا بك في لوحة إدارة صيدلية د. صالح صبري</p></div></div><div className="user"><button className="secondary" onClick={()=>notify("لا توجد إشعارات جديدة")}><Bell size={15}/></button><div className="avatar">م</div><span>مدير النظام</span></div></header>
 {section==="dashboard"&&<Dashboard products={products} orders={orders} rx={rx} go={setSection}/>}
 {section==="products"&&<Products rows={filtered} query={query} setQuery={setQuery} add={()=>setModal("product")}/>}
 {section==="inventory"&&<Inventory rows={filtered} query={query} setQuery={setQuery} add={()=>setModal("batch")}/>}
 {section==="orders"&&<Orders rows={filteredOrders} query={query} setQuery={setQuery} change={statusOrder}/>}
 {section==="prescriptions"&&<Prescriptions rows={rx} review={statusRx}/>}
 {section==="customers"&&<Customers/>}{section==="reports"&&<Reports/>}{section==="settings"&&<SettingsPage api={api}/>}
 </main>
 {modal&&<div className="modalbg" onClick={e=>{if(e.target===e.currentTarget)setModal(null)}}><div className="modal"><div className="modalhead"><h3>{modal==="product"?"إضافة دواء أو منتج":"إضافة دفعة مخزون"}</h3><button className="secondary" onClick={()=>setModal(null)}><X size={15}/></button></div>
 {modal==="product"?<form onSubmit={addProduct}><Field label="اسم الدواء"><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></Field><div className="formgrid"><Field label="القسم"><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>أدوية عامة</option><option>مسكنات</option><option>أدوية البرد</option><option>فيتامينات</option><option>العناية بالبشرة</option></select></Field><Field label="كود المنتج"><input value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})}/></Field><Field label="سعر الشراء"><input required type="number" min="0" step=".01" value={form.buy} onChange={e=>setForm({...form,buy:e.target.value})}/></Field><Field label="سعر البيع"><input required type="number" min="0" step=".01" value={form.sell} onChange={e=>setForm({...form,sell:e.target.value})}/></Field><Field label="الكمية"><input required type="number" min="0" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></Field><Field label="تاريخ الصلاحية"><input type="date" value={form.expiry} onChange={e=>setForm({...form,expiry:e.target.value})}/></Field></div><div className="actions"><button className="primary">حفظ المنتج</button><button type="button" className="secondary" onClick={()=>setModal(null)}>إلغاء</button></div></form>
 :<form onSubmit={addBatch}><Field label="الدواء"><select value={batch.id} onChange={e=>setBatch({...batch,id:e.target.value})}>{products.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></Field><div className="formgrid"><Field label="رقم التشغيلة"><input required value={batch.number} onChange={e=>setBatch({...batch,number:e.target.value})}/></Field><Field label="تاريخ الصلاحية"><input required type="date" value={batch.expiry} onChange={e=>setBatch({...batch,expiry:e.target.value})}/></Field><Field label="سعر الشراء"><input required type="number" min="0" step=".01" value={batch.buy} onChange={e=>setBatch({...batch,buy:e.target.value})}/></Field><Field label="سعر البيع"><input required type="number" min="0" step=".01" value={batch.sell} onChange={e=>setBatch({...batch,sell:e.target.value})}/></Field><Field label="الكمية المضافة"><input required type="number" min="1" value={batch.qty} onChange={e=>setBatch({...batch,qty:e.target.value})}/></Field></div><div className="actions"><button className="primary">إضافة الدفعة</button><button type="button" className="secondary" onClick={()=>setModal(null)}>إلغاء</button></div></form>}</div></div>}
 {toast&&<div className="toast">{toast}</div>}
 </div>;
}
function Field({label,children}:{label:string;children:React.ReactNode}){return <div className="field"><label>{label}</label>{children}</div>}
function Stat({title,value,note,icon}:{title:string;value:string;note:string;icon:React.ReactNode}){return <div className="card stat"><div className="stathead"><span>{title}</span><span className="ico">{icon}</span></div><div className="value">{value}</div><div className="hint">{note}</div></div>}
function Dashboard({products,orders,rx,go}:{products:Product[];orders:Order[];rx:Rx[];go:(s:string)=>void}){
 const chart=[{d:"السبت",v:4200},{d:"الأحد",v:5100},{d:"الإثنين",v:3900},{d:"الثلاثاء",v:6200},{d:"الأربعاء",v:5700},{d:"الخميس",v:7300},{d:"الجمعة",v:6800}];
 return <><div className="stats"><Stat title="مبيعات اليوم" value="7,850 ج.م" note="بيانات عرض تجريبية" icon={<Wallet size={17}/>}/><Stat title="طلبات اليوم" value="24" note="من التطبيق والموقع" icon={<ShoppingCart size={17}/>}/><Stat title="إجمالي المنتجات" value={String(products.length)} note="منتج في الكتالوج" icon={<Package size={17}/>}/><Stat title="روشتات تنتظر المراجعة" value={String(rx.filter(x=>x.status==="بانتظار المراجعة").length)} note="تحتاج مراجعة الصيدلي" icon={<FileText size={17}/>}/></div>
 <div className="middle"><section className="card panel"><div className="panelhead"><div><h3>تحليل المبيعات</h3><p>ملخص المبيعات الأسبوعية — جنيه مصري</p></div><span className="badge">آخر 7 أيام</span></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16845b" stopOpacity=".24"/><stop offset="100%" stopColor="#16845b" stopOpacity="0"/></linearGradient></defs><CartesianGrid stroke="#edf2ef" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="d" tick={{fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fontSize:10}} axisLine={false} tickLine={false}/><Tooltip formatter={(v:any)=>[egp(+v),"المبيعات"]}/><Area dataKey="v" stroke="#16845b" strokeWidth={2.5} fill="url(#fill)"/></AreaChart></ResponsiveContainer></div></section>
 <section className="card panel"><div className="panelhead"><div><h3>تنبيهات مهمة</h3><p>تحتاج متابعة فريق الصيدلية</p></div><Bell size={16}/></div><div className="alerts"><div className="alert"><i><Boxes size={15}/></i><div><b>{products.filter(p=>p.stock<=12).length} منتجات مخزونها منخفض</b><span>يرجى مراجعة الكميات</span></div></div><div className="alert"><i><CalendarClock size={15}/></i><div><b>منتج قريب من انتهاء الصلاحية</b><span>أوميبرازول 20 مجم — 28 ديسمبر 2026</span></div></div><div className="alert"><i><FileText size={15}/></i><div><b>{rx.filter(x=>x.status==="بانتظار المراجعة").length} روشتات بانتظار المراجعة</b><span>راجع الوصفات قبل صرف الأدوية</span></div></div><div className="alert"><i><Truck size={15}/></i><div><b>{orders.filter(o=>o.status==="PROCESSING").length} طلبات قيد التجهيز</b><span>تابع التجهيز والتوصيل</span></div></div></div></section></div>
 <section className="card tablecard"><div className="panelhead"><div><h3>أحدث الطلبات</h3><p>آخر الطلبات الواردة من العملاء</p></div><button className="secondary" onClick={()=>go("orders")}>عرض الكل ←</button></div><OrderTable rows={orders.slice(0,4)}/></section></>;
}
function Products({rows,query,setQuery,add}:{rows:Product[];query:string;setQuery:(s:string)=>void;add:()=>void}){return <section className="card tablecard"><div className="toolbar"><SearchBox value={query} change={setQuery} placeholder="ابحث باسم الدواء أو الكود"/><button className="primary" onClick={add}><Plus size={14}/> إضافة دواء</button></div><div className="panelhead"><div><h3>الأدوية والمنتجات</h3><p>إدارة المنتجات وأسعار البيع والشراء</p></div><span className="badge">{rows.length} منتجات</span></div><div style={{overflowX:"auto"}}><table><thead><tr><th>اسم المنتج</th><th>الكود</th><th>القسم</th><th>سعر الشراء</th><th>سعر البيع</th><th>المخزون</th><th>الحالة</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td>{p.sku}</td><td>{p.category}</td><td>{egp(p.buy)}</td><td><b>{egp(p.sell)}</b></td><td>{p.stock}</td><td><span className={`badge ${p.stock<=12?"warn":""}`}>{p.stock<=12?"مخزون منخفض":"متوفر"}</span></td></tr>)}</tbody></table>{!rows.length&&<div className="hint">لا توجد نتائج</div>}</div></section>}
function Inventory({rows,query,setQuery,add}:{rows:Product[];query:string;setQuery:(s:string)=>void;add:()=>void}){const [tab,setTab]=useState("all");const data=rows.filter(p=>tab==="all"||(tab==="low"&&p.stock<=12)||(tab==="expiry"&&new Date(p.expiry).getTime()-Date.now()<120*86400000));return <section className="card tablecard"><div className="toolbar"><SearchBox value={query} change={setQuery} placeholder="ابحث في المخزون"/><button className="primary" onClick={add}><Plus size={14}/> إضافة دفعة مخزون</button></div><div className="toolbar">{[["all","كل المنتجات"],["low","مخزون منخفض"],["expiry","قرب انتهاء الصلاحية"]].map(([v,l])=><button key={v} className={tab===v?"primary":"secondary"} onClick={()=>setTab(v)}>{l}</button>)}</div><div style={{overflowX:"auto"}}><table><thead><tr><th>الدواء</th><th>رقم التشغيلة</th><th>تاريخ الصلاحية</th><th>سعر الشراء</th><th>سعر البيع</th><th>الكمية</th><th>الحالة</th></tr></thead><tbody>{data.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td>LOT-{p.id}001</td><td>{new Date(p.expiry).toLocaleDateString("ar-EG")}</td><td>{egp(p.buy)}</td><td>{egp(p.sell)}</td><td>{p.stock}</td><td><span className={`badge ${p.stock<=12?"warn":""}`}>{p.stock<=12?"منخفض":"متوفر"}</span></td></tr>)}</tbody></table></div></section>}
function SearchBox({value,change,placeholder}:{value:string;change:(s:string)=>void;placeholder:string}){return <div className="search"><Search size={15}/><input value={value} onChange={e=>change(e.target.value)} placeholder={placeholder}/></div>}
function Orders({rows,query,setQuery,change}:{rows:Order[];query:string;setQuery:(s:string)=>void;change:(id:string,s:string)=>void}){return <section className="card tablecard"><div className="toolbar"><SearchBox value={query} change={setQuery} placeholder="ابحث برقم الطلب أو العميل أو الهاتف"/></div><div className="panelhead"><div><h3>إدارة الطلبات</h3><p>طلبات التطبيق الواردة إلى الصيدلية</p></div><span className="badge">{rows.length} طلبات</span></div><OrderTable rows={rows} change={change}/></section>}
function OrderTable({rows,change}:{rows:Order[];change?:(id:string,s:string)=>void}){const labels:Record<string,string>={PENDING:"بانتظار التأكيد",CONFIRMED:"تم التأكيد",PROCESSING:"قيد التجهيز",READY:"جاهز للتوصيل",SHIPPED:"خرج للتوصيل",COMPLETED:"تم التوصيل",CANCELLED:"ملغي"};const next:Record<string,string[]>={PENDING:["CONFIRMED","CANCELLED"],CONFIRMED:["PROCESSING","CANCELLED"],PROCESSING:["READY","CANCELLED"],READY:["SHIPPED","COMPLETED"],SHIPPED:["COMPLETED"]};return <div style={{overflowX:"auto"}}><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الهاتف</th><th>عنوان التوصيل</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th>{change&&<th>تحديث</th>}</tr></thead><tbody>{rows.map(o=><tr key={o.id}><td><b>{o.id.slice(0,8)}</b></td><td>{o.customer}</td><td>{o.phone||"—"}</td><td>{o.address||"—"}</td><td>{o.date}</td><td><b>{egp(o.total)}</b></td><td><span className={`badge ${badge(labels[o.status]||o.status)}`}>{labels[o.status]||o.status}</span></td>{change&&<td><select aria-label="تحديث الحالة" value={o.status} onChange={e=>change(o.id,e.target.value)} style={{border:"1px solid #e5ece7",borderRadius:7,fontSize:9,padding:5}}><option value={o.status}>{labels[o.status]||o.status}</option>{(next[o.status]||[]).map(status=><option key={status} value={status}>{labels[status]}</option>)}</select></td>}</tr>)}</tbody></table>{!rows.length&&<p className="hint">لا توجد طلبات مطابقة</p>}</div>}
function Prescriptions({rows,review}:{rows:Rx[];review:(id:string,ok:boolean)=>void}){return <section className="card tablecard"><div className="panelhead"><div><h3>مراجعة الروشتات الطبية</h3><p>قائمة الوصفات التي تحتاج مراجعة الصيدلي</p></div><span className="badge warn">{rows.filter(x=>x.status==="بانتظار المراجعة").length} تنتظر</span></div><div style={{overflowX:"auto"}}><table><thead><tr><th>رقم الروشتة</th><th>العميل</th><th>تاريخ الرفع</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><b>{x.id}</b></td><td>{x.customer}</td><td>{x.date}</td><td><span className={`badge ${badge(x.status)}`}>{x.status}</span></td><td>{x.status==="بانتظار المراجعة"?<><button className="primary" style={{padding:"6px 9px"}} onClick={()=>review(x.id,true)}><CheckCircle2 size={12}/> موافقة</button> <button className="secondary" onClick={()=>review(x.id,false)}>رفض</button></>:<span className="sub">تمت المراجعة</span>}</td></tr>)}</tbody></table></div><p className="hint">واجهة تجريبية: لا تستخدم لاعتماد وصفات حقيقية دون مراجعة الصيدلي المختص.</p></section>}
function Customers(){return <section className="card tablecard"><div className="panelhead"><div><h3>العملاء والمستخدمون</h3><p>بيانات توضيحية للواجهة</p></div></div><table><thead><tr><th>الاسم</th><th>رقم الهاتف</th><th>عدد الطلبات</th><th>الحالة</th></tr></thead><tbody>{[["أحمد محمد","01012345678","12"],["منى السيد","01123456789","8"],["محمود علي","01234567890","5"],["سارة حسن","01512345678","3"]].map(x=><tr key={x[1]}><td>{x[0]}</td><td>{x[1]}</td><td>{x[2]}</td><td><span className="badge">نشط</span></td></tr>)}</tbody></table></section>}
function Reports(){return <div className="card panel"><h3>تقارير المبيعات</h3><p className="hint">الأرقام التالية بيانات تجريبية وليست مبيعات فعلية.</p><div className="stats"><Stat title="إجمالي المبيعات" value="48,250 ج.م" note="هذا الشهر" icon={<Wallet size={16}/>}/><Stat title="عدد الطلبات" value="186" note="هذا الشهر" icon={<ShoppingCart size={16}/>}/><Stat title="متوسط الطلب" value="259 ج.م" note="متوسط قيمة الطلب" icon={<Activity size={16}/>}/><Stat title="منتجات نشطة" value="5" note="في الكتالوج" icon={<Package size={16}/>}/></div></div>}
function SettingsPage({api}:{api:string}){return <div className="middle"><section className="card panel"><h3>هوية الصيدلية</h3><Field label="اسم الصيدلية"><input readOnly value="DR saleh sabry"/></Field><Field label="اللغة"><input readOnly value="العربية"/></Field><Field label="العملة"><input readOnly value="الجنيه المصري EGP"/></Field></section><section className="card panel"><h3>اتصال Backend API</h3><p className="hint">NEXT_PUBLIC_API_URL</p><span className="badge warn">{api}</span><p className="hint">الواجهة تعرض بيانات تجريبية حتى يتم ربط عمليات API.</p></section></div>}
>>>>>>> 2af1252f9481d80af5b3298d1f9f452ac367e2d4

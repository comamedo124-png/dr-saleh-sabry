import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const ACCESS_COOKIE = 'admin_api_access';
const REFRESH_COOKIE = 'admin_api_refresh';
const ACCESS_MAX_AGE = 60 * 60;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;
const ALLOWED_ROOTS = new Set([
  'admin',
  'categories',
  'catalog',
  'inventory',
  'orders',
  'prescriptions',
  'products',
]);

type Tokens = {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: { role?: string } | null;
};

type RouteContext = { params: { path: string[] } };

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/api',
    maxAge,
  };
}

async function proxy(request: NextRequest, context: RouteContext) {
  const baseUrl = process.env.API_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return NextResponse.json(
      { message: 'خدمة الـ Backend غير مهيأة على الخادم.' },
      { status: 503 },
    );
  }

  const path = context.params.path ?? [];
  if (
    path.length === 0 ||
    !ALLOWED_ROOTS.has(path[0]) ||
    path.some((segment) => segment === '.' || segment === '..')
  ) {
    return NextResponse.json({ message: 'المسار غير مسموح.' }, { status: 404 });
  }
  if (!['GET', 'POST', 'PATCH'].includes(request.method)) {
    return NextResponse.json({ message: 'طريقة الطلب غير مسموحة.' }, { status: 405 });
  }

  const jar = cookies();
  const accessToken = jar.get(ACCESS_COOKIE)?.value;
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!accessToken && !refreshToken) {
    return NextResponse.json({ message: 'سجّل الدخول إلى لوحة الإدارة.' }, { status: 401 });
  }

  const encodedPath = path.map((segment) => encodeURIComponent(segment)).join('/');
  const url = `${baseUrl}/${encodedPath}${new URL(request.url).search}`;
  const body = request.method === 'GET' ? undefined : await request.text();
  const send = (token: string) =>
    fetch(url, {
      method: request.method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      },
      body,
      cache: 'no-store',
    });

  let currentAccessToken = accessToken;
  let refreshed: Tokens | undefined;
  let upstream: Response | undefined;

  if (currentAccessToken) {
    upstream = await send(currentAccessToken);
  }
  if ((!upstream || upstream.status === 401) && refreshToken) {
    const refreshResponse = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
    if (refreshResponse.ok) {
      refreshed = (await refreshResponse.json()) as Tokens;
      if (
        !refreshed.accessToken ||
        !refreshed.refreshToken ||
        refreshed.user?.role?.toUpperCase() !== 'ADMIN'
      ) {
        return clearSession(
          NextResponse.json(
            { message: 'هذا الحساب لا يملك صلاحية دخول لوحة الإدارة.' },
            { status: 403 },
          ),
        );
      }
      currentAccessToken = refreshed.accessToken;
      upstream = await send(currentAccessToken);
    } else {
      return clearSession(
        NextResponse.json(
          { message: 'انتهت جلسة الدخول؛ سجّل الدخول مجددًا.' },
          { status: 401 },
        ),
      );
    }
  }

  if (!upstream) {
    return NextResponse.json(
      { message: 'تعذر التحقق من جلسة الدخول.' },
      { status: 401 },
    );
  }

  const responseBody = await upstream.text();
  const response = new NextResponse(responseBody, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json',
    },
  });
  if (refreshed?.accessToken && refreshed.refreshToken) {
    response.cookies.set(
      ACCESS_COOKIE,
      refreshed.accessToken,
      cookieOptions(Math.min(ACCESS_MAX_AGE, Math.max(1, refreshed.expiresIn ?? ACCESS_MAX_AGE))),
    );
    response.cookies.set(
      REFRESH_COOKIE,
      refreshed.refreshToken,
      cookieOptions(REFRESH_MAX_AGE),
    );
  }
  return response;
}

function clearSession(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, '', cookieOptions(0));
  response.cookies.set(REFRESH_COOKIE, '', cookieOptions(0));
  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;

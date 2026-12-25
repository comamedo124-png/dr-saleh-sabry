import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

const ACCESS_COOKIE = 'admin_api_access';
const REFRESH_COOKIE = 'admin_api_refresh';
const ACCESS_MAX_AGE = 60 * 60;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

type LoginResponse = {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  user?: {
    id?: string;
    fullName?: string | null;
    role?: string;
  } | null;
};

function apiBaseUrl() {
  return process.env.API_URL?.trim().replace(/\/+$/, '');
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/api',
    maxAge,
  };
}

export async function GET() {
  const jar = cookies();
  return NextResponse.json({
    configured: Boolean(apiBaseUrl()),
    authenticated: Boolean(
      jar.get(ACCESS_COOKIE)?.value || jar.get(REFRESH_COOKIE)?.value,
    ),
  });
}

export async function POST(request: NextRequest) {
  const baseUrl = apiBaseUrl();
  if (!baseUrl) {
    return NextResponse.json(
      { message: 'خدمة الـ Backend غير مهيأة على الخادم.' },
      { status: 503 },
    );
  }

  let credentials: { email?: unknown; password?: unknown };
  try {
    credentials = await request.json();
  } catch {
    return NextResponse.json({ message: 'بيانات الدخول غير صالحة.' }, { status: 400 });
  }
  if (
    typeof credentials.email !== 'string' ||
    credentials.email.length > 320 ||
    typeof credentials.password !== 'string' ||
    credentials.password.length > 1024 ||
    !credentials.email.trim() ||
    !credentials.password
  ) {
    return NextResponse.json({ message: 'أدخل البريد وكلمة المرور.' }, { status: 400 });
  }

  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      email: credentials.email.trim(),
      password: credentials.password,
    }),
    cache: 'no-store',
  });
  let result: LoginResponse;
  try {
    result = await response.json();
  } catch {
    return NextResponse.json(
      { message: 'تعذر قراءة استجابة خدمة الدخول.' },
      { status: 502 },
    );
  }

  if (!response.ok) {
    return NextResponse.json(
      { message: 'بيانات تسجيل الدخول غير صحيحة.' },
      { status: response.status },
    );
  }
  if (
    !result.accessToken ||
    !result.refreshToken ||
    !result.user?.id ||
    result.user.role?.toUpperCase() !== 'ADMIN'
  ) {
    return NextResponse.json(
      { message: 'هذا الحساب لا يملك صلاحية دخول لوحة الإدارة.' },
      { status: 403 },
    );
  }

  const nextResponse = NextResponse.json({
    user: { id: result.user.id, fullName: result.user.fullName ?? '' },
  });
  nextResponse.cookies.set(
    ACCESS_COOKIE,
    result.accessToken,
    cookieOptions(Math.min(ACCESS_MAX_AGE, Math.max(1, result.expiresIn ?? ACCESS_MAX_AGE))),
  );
  nextResponse.cookies.set(
    REFRESH_COOKIE,
    result.refreshToken,
    cookieOptions(REFRESH_MAX_AGE),
  );
  return nextResponse;
}

export async function DELETE() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(ACCESS_COOKIE, '', cookieOptions(0));
  response.cookies.set(REFRESH_COOKIE, '', cookieOptions(0));
  return response;
}

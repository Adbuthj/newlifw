import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const ACCESS_COOKIE_NAME = 'nlc_access';

async function readAccessPayload(req: NextRequest) {
  const token = req.cookies.get(ACCESS_COOKIE_NAME)?.value;
  if (!token) return null;
  const secret = process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-change-in-production-32chars';
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    return {
      sub: payload.sub,
      role: String(payload.role || ''),
      status: String(payload.status || ''),
    };
  } catch {
    return null;
  }
}

function getRequestIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminRoute = pathname.startsWith('/admin') || pathname.startsWith('/api/admin');
  const isPortalRoute = pathname.startsWith('/portal') || pathname.startsWith('/api/member');

  if (!isAdminRoute && !isPortalRoute) {
    return NextResponse.next();
  }

  // Optional Admin IP allowlist enforcement at edge
  if (isAdminRoute) {
    const allowlist = (process.env.ADMIN_IP_ALLOWLIST || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowlist.length > 0) {
      const ip = getRequestIp(req);
      if (!allowlist.includes(ip)) {
        if (pathname.startsWith('/api/')) {
          return NextResponse.json({ error: 'Access denied from this IP address' }, { status: 403 });
        }
        return NextResponse.redirect(new URL('/login?error=ip_denied', req.url));
      }
    }
  }

  const user = await readAccessPayload(req);
  if (!user || user.status !== 'APPROVED') {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminRoute && user.role !== 'CONTENT_ADMIN' && user.role !== 'SUPER_ADMIN') {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }
    return NextResponse.redirect(new URL('/portal', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/portal/:path*', '/admin/:path*', '/api/member/:path*', '/api/admin/:path*'],
};

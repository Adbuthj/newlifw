import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { SignJWT, jwtVerify } from 'jose';
import { Role, UserStatus } from '@prisma/client';
import { env } from './env';
import { prisma } from './prisma';
import { generateSecureToken, sha256 } from './crypto';
import { getClientIp } from './rate-limit';

export const ACCESS_COOKIE_NAME = 'nlc_access';
export const REFRESH_COOKIE_NAME = 'nlc_refresh';

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  role: Role;
  status: UserStatus;
  twoFactorVerified: boolean;
}

export interface AuthUser {
  id: string;
  sessionId: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  twoFactorEnabled: boolean;
}

const accessKey = () => new TextEncoder().encode(env.jwtAccessSecret);
const refreshKey = () => new TextEncoder().encode(env.jwtRefreshSecret);

export async function signAccessToken(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({
    sid: payload.sid,
    role: payload.role,
    status: payload.status,
    tfa: payload.twoFactorVerified,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${env.accessTokenTtlSeconds}s`)
    .sign(accessKey());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, accessKey());
    if (!payload.sub || !payload.sid || !payload.role || !payload.status) {
      return null;
    }
    return {
      sub: payload.sub,
      sid: String(payload.sid),
      role: payload.role as Role,
      status: payload.status as UserStatus,
      twoFactorVerified: Boolean(payload.tfa),
    };
  } catch {
    return null;
  }
}

export async function signPre2faToken(userId: string): Promise<string> {
  return new SignJWT({ purpose: 'pre_2fa' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(refreshKey());
}

export async function verifyPre2faToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, refreshKey());
    if (payload.purpose !== 'pre_2fa' || !payload.sub) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export async function createSessionAndCookies(params: {
  userId: string;
  role: Role;
  status: UserStatus;
  twoFactorVerified: boolean;
  ipAddress?: string;
  userAgent?: string;
}): Promise<string> {
  const rawRefresh = generateSecureToken(48);
  const refreshHash = sha256(rawRefresh);
  const expiresAt = new Date(Date.now() + env.refreshTokenTtlSeconds * 1000);

  const session = await prisma.session.create({
    data: {
      userId: params.userId,
      refreshTokenHash: refreshHash,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent?.slice(0, 300),
      expiresAt,
      lastActivityAt: new Date(),
    },
  });

  const accessToken = await signAccessToken({
    sub: params.userId,
    sid: session.id,
    role: params.role,
    status: params.status,
    twoFactorVerified: params.twoFactorVerified,
  });

  const cookieStore = await cookies();
  cookieStore.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: env.accessTokenTtlSeconds,
  });
  cookieStore.set(REFRESH_COOKIE_NAME, rawRefresh, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: env.refreshTokenTtlSeconds,
  });

  return session.id;
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_COOKIE_NAME);
  cookieStore.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 0,
  });
}

export async function getAuthenticatedUser(req?: NextRequest): Promise<AuthUser | null> {
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(ACCESS_COOKIE_NAME)?.value;
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  }

  if (!token) return null;
  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  const session = await prisma.session.findUnique({
    where: { id: payload.sid },
    include: { user: true },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    return null;
  }

  // Enforce inactivity auto-logout
  const inactiveMs = Date.now() - session.lastActivityAt.getTime();
  if (inactiveMs > env.inactivityTimeoutSeconds * 1000) {
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return null;
  }

  // Enforce approved user status on every request
  if (session.user.status !== 'APPROVED') {
    return null;
  }

  // Enforce mandatory 2FA for admins
  const isAdmin = session.user.role === 'CONTENT_ADMIN' || session.user.role === 'SUPER_ADMIN';
  if (isAdmin && session.user.twoFactorEnabled && !payload.twoFactorVerified) {
    return null;
  }

  // Update sliding activity timestamp (throttled to avoid excessive DB writes)
  if (inactiveMs > 60_000) {
    await prisma.session.update({
      where: { id: session.id },
      data: { lastActivityAt: new Date() },
    });
  }

  return {
    id: session.user.id,
    sessionId: session.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    status: session.user.status,
    twoFactorEnabled: session.user.twoFactorEnabled,
  };
}

export function isAdminRole(role: Role): boolean {
  return role === 'CONTENT_ADMIN' || role === 'SUPER_ADMIN';
}

export function isIpAllowedForAdmin(req: NextRequest): boolean {
  if (env.adminIpAllowlist.length === 0) return true;
  const clientIp = getClientIp(req.headers);
  return env.adminIpAllowlist.includes(clientIp);
}

export async function requireMember(req: NextRequest): Promise<AuthUser | null> {
  const user = await getAuthenticatedUser(req);
  if (!user || user.status !== 'APPROVED') return null;
  return user;
}

export async function requireAdmin(
  req: NextRequest,
  allowedRoles: Role[] = ['CONTENT_ADMIN', 'SUPER_ADMIN']
): Promise<{ user: AuthUser | null; reason?: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'IP_BLOCKED' | 'TWO_FACTOR_REQUIRED' }> {
  if (!isIpAllowedForAdmin(req)) {
    return { user: null, reason: 'IP_BLOCKED' };
  }
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return { user: null, reason: 'UNAUTHENTICATED' };
  }
  if (!allowedRoles.includes(user.role)) {
    return { user: null, reason: 'FORBIDDEN' };
  }
  if (!user.twoFactorEnabled) {
    return { user, reason: 'TWO_FACTOR_REQUIRED' };
  }
  return { user };
}

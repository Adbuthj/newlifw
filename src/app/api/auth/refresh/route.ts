import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  clearSessionCookies,
  signAccessToken,
} from '@/lib/auth';
import { generateSecureToken, sha256 } from '@/lib/crypto';
import { env } from '@/lib/env';
import { enforceCsrf, jsonError } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const rawRefresh = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
  if (!rawRefresh) {
    return jsonError('No refresh token provided', 401);
  }

  const session = await prisma.session.findUnique({
    where: { refreshTokenHash: sha256(rawRefresh) },
    include: { user: true },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.status !== 'APPROVED') {
    await clearSessionCookies();
    return jsonError('Session is invalid or expired', 401);
  }

  const inactiveMs = Date.now() - session.lastActivityAt.getTime();
  if (inactiveMs > env.inactivityTimeoutSeconds * 1000) {
    await prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    await clearSessionCookies();
    return jsonError('Session expired due to inactivity', 401);
  }

  // Rotate refresh token on every refresh
  const nextRawRefresh = generateSecureToken(48);
  await prisma.session.update({
    where: { id: session.id },
    data: {
      refreshTokenHash: sha256(nextRawRefresh),
      lastActivityAt: new Date(),
    },
  });

  const accessToken = await signAccessToken({
    sub: session.user.id,
    sid: session.id,
    role: session.user.role,
    status: session.user.status,
    twoFactorVerified: session.user.twoFactorEnabled,
  });

  const res = NextResponse.json({ refreshed: true });
  res.cookies.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: env.accessTokenTtlSeconds,
  });
  res.cookies.set(REFRESH_COOKIE_NAME, nextRawRefresh, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: env.refreshTokenTtlSeconds,
  });

  return res;
}

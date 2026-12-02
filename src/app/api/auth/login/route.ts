import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { loginSchema } from '@/lib/validators';
import { verifyPassword } from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { verifyCaptchaToken } from '@/lib/captcha';
import { createSessionAndCookies, isAdminRole, signPre2faToken } from '@/lib/auth';
import { notifyAdminsOfLoginActivity } from '@/lib/notifications';
import { enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(req.headers);
  const ua = req.headers.get('user-agent') || undefined;

  try {
    const rate = await checkRateLimit(`login:${ip}`, 15, 900, 900);
    if (!rate.allowed) {
      await notifyAdminsOfLoginActivity({
        action: 'LOGIN_RATE_LIMITED',
        outcomeLabel: 'Rate-Limited Login Attempt',
        ipAddress: ip,
        userAgent: ua,
        severity: 'ALERT',
        details: { retryAfterSeconds: rate.retryAfterSeconds },
      });
      return jsonError('Too many login attempts. Please wait before trying again.', 429);
    }

    const body = await req.json();
    const data = loginSchema.parse(body);

    const captchaOk = await verifyCaptchaToken(data.captchaToken, ip);
    if (!captchaOk) {
      await notifyAdminsOfLoginActivity({
        actorEmail: data.email,
        action: 'LOGIN_FAILED_CAPTCHA',
        outcomeLabel: 'Failed Login Attempt (CAPTCHA)',
        ipAddress: ip,
        userAgent: ua,
        severity: 'WARNING',
      });
      return jsonError('CAPTCHA verification failed', 400);
    }

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      await notifyAdminsOfLoginActivity({
        actorEmail: data.email,
        action: 'LOGIN_FAILED_UNKNOWN_USER',
        outcomeLabel: 'Failed Login Attempt (Unknown Email)',
        ipAddress: ip,
        userAgent: ua,
        severity: 'WARNING',
      });
      return jsonError('Invalid email or password', 401);
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await notifyAdminsOfLoginActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN_BLOCKED_LOCKED',
        outcomeLabel: 'Blocked Login Attempt (Account Locked)',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        severity: 'WARNING',
      });
      return jsonError('Account is temporarily locked due to failed login attempts. Try again later.', 423);
    }

    const passwordValid = await verifyPassword(data.password, user.passwordHash);
    if (!passwordValid) {
      const nextFailures = user.failedLoginAttempts + 1;
      const shouldLock = nextFailures >= MAX_FAILED_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextFailures,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null,
        },
      });

      await notifyAdminsOfLoginActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: shouldLock ? 'ACCOUNT_LOCKED_BRUTE_FORCE' : 'LOGIN_FAILED_BAD_PASSWORD',
        outcomeLabel: shouldLock ? 'Account Locked (Brute Force)' : 'Failed Login Attempt (Wrong Password)',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        severity: shouldLock ? 'ALERT' : 'WARNING',
        details: { failedAttempts: nextFailures },
      });

      return jsonError('Invalid email or password', 401);
    }

    if (user.status === 'PENDING_EMAIL') {
      await notifyAdminsOfLoginActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN_BLOCKED_STATUS',
        outcomeLabel: 'Blocked Login Attempt (Unverified Email)',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        severity: 'WARNING',
        details: { status: user.status },
      });
      return jsonError('Please verify your email address before signing in.', 403);
    }
    if (user.status === 'PENDING_APPROVAL') {
      await notifyAdminsOfLoginActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN_BLOCKED_STATUS',
        outcomeLabel: 'Blocked Login Attempt (Pending Approval)',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        severity: 'WARNING',
        details: { status: user.status },
      });
      return jsonError('Your account is awaiting administrator approval.', 403);
    }
    if (user.status === 'SUSPENDED') {
      await notifyAdminsOfLoginActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN_BLOCKED_STATUS',
        outcomeLabel: 'Blocked Login Attempt (Suspended Account)',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        severity: 'ALERT',
        details: { status: user.status },
      });
      return jsonError('Your account has been suspended. Please contact the church office.', 403);
    }

    // Reset failed counter
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastActivityAt: new Date(),
      },
    });

    // If user has 2FA enabled, require TOTP verification step
    if (user.twoFactorEnabled) {
      const challengeToken = await signPre2faToken(user.id);
      await notifyAdminsOfLoginActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN_2FA_CHALLENGE',
        outcomeLabel: 'Login Password Verified (Awaiting 2FA)',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
      });
      return NextResponse.json({
        requiresTwoFactor: true,
        challengeToken,
      });
    }

    // Create session; if admin has not yet enrolled 2FA, UI directs them to mandatory 2FA enrollment
    await createSessionAndCookies({
      userId: user.id,
      role: user.role,
      status: user.status,
      twoFactorVerified: false,
      ipAddress: ip,
      userAgent: ua,
    });

    await notifyAdminsOfLoginActivity({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'LOGIN_SUCCESS',
      outcomeLabel: 'Successful Login',
      targetType: 'User',
      targetId: user.id,
      ipAddress: ip,
      userAgent: ua,
    });

    const mustEnroll2fa = isAdminRole(user.role) && !user.twoFactorEnabled;

    return NextResponse.json({
      requiresTwoFactor: false,
      mustEnroll2fa,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

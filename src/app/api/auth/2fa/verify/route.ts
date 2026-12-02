import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verify2faSchema } from '@/lib/validators';
import { createSessionAndCookies, verifyPre2faToken } from '@/lib/auth';
import { decryptSensitive, verifyPassword } from '@/lib/crypto';
import { verifyTotpCode } from '@/lib/totp';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { notifyAdminsOfLoginActivity } from '@/lib/notifications';
import { enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(req.headers);
  const ua = req.headers.get('user-agent') || undefined;

  try {
    const rate = await checkRateLimit(`2fa:${ip}`, 10, 600, 900);
    if (!rate.allowed) {
      return jsonError('Too many 2FA attempts. Please wait.', 429);
    }

    const body = await req.json();
    const { challengeToken, code } = verify2faSchema.parse(body);

    const userId = await verifyPre2faToken(challengeToken);
    if (!userId) {
      return jsonError('2FA session expired. Please sign in again.', 401);
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== 'APPROVED' || !user.twoFactorEnabled || !user.twoFactorSecretEnc) {
      return jsonError('Invalid 2FA state', 401);
    }

    const secret = decryptSensitive(user.twoFactorSecretEnc);
    let verified = verifyTotpCode(secret, code);

    // Check one-time backup codes if TOTP didn't match
    if (!verified && user.twoFactorBackupCodes.length > 0) {
      const normalized = code.trim().toUpperCase();
      for (let i = 0; i < user.twoFactorBackupCodes.length; i++) {
        if (await verifyPassword(normalized, user.twoFactorBackupCodes[i])) {
          verified = true;
          const remaining = user.twoFactorBackupCodes.filter((_, idx) => idx !== i);
          await prisma.user.update({
            where: { id: user.id },
            data: { twoFactorBackupCodes: remaining },
          });
          break;
        }
      }
    }

    if (!verified) {
      await notifyAdminsOfLoginActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'TWO_FACTOR_FAILED',
        outcomeLabel: 'Failed 2FA Verification',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
        userAgent: ua,
        severity: 'WARNING',
      });
      return jsonError('Invalid 2FA verification code', 401);
    }

    await createSessionAndCookies({
      userId: user.id,
      role: user.role,
      status: user.status,
      twoFactorVerified: true,
      ipAddress: ip,
      userAgent: ua,
    });

    await notifyAdminsOfLoginActivity({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'LOGIN_2FA_SUCCESS',
      outcomeLabel: 'Successful Login (2FA Verified)',
      targetType: 'User',
      targetId: user.id,
      ipAddress: ip,
      userAgent: ua,
    });

    return NextResponse.json({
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

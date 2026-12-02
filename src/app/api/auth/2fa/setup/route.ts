import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { createSessionAndCookies, getAuthenticatedUser, isAdminRole } from '@/lib/auth';
import { decryptSensitive, encryptSensitive, generateBackupCodes, hashPassword } from '@/lib/crypto';
import { generateQrCodeDataUrl, generateTotpSecret, verifyTotpCode } from '@/lib/totp';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';

const confirmSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app'),
});

// Step 1: Generate secret & QR code for authenticator app
export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const user = await getAuthenticatedUser(req);
  if (!user) return jsonError('Unauthorized', 401);

  const { secretBase32, otpauthUrl } = generateTotpSecret(user.email);
  const qrDataUrl = await generateQrCodeDataUrl(otpauthUrl);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      twoFactorSecretEnc: encryptSensitive(secretBase32),
    },
  });

  return NextResponse.json({
    qrDataUrl,
    manualKey: secretBase32,
  });
}

// Step 2: Confirm code to enable 2FA and issue fresh verified session cookies
export async function PUT(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const user = await getAuthenticatedUser(req);
  if (!user) return jsonError('Unauthorized', 401);

  try {
    const body = await req.json();
    const { code } = confirmSchema.parse(body);

    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser?.twoFactorSecretEnc) {
      return jsonError('Initialize 2FA setup first', 400);
    }

    const secret = decryptSensitive(dbUser.twoFactorSecretEnc);
    if (!verifyTotpCode(secret, code)) {
      return jsonError('Invalid verification code. Please check your authenticator clock and try again.', 400);
    }

    const plainBackupCodes = generateBackupCodes(8);
    const hashedBackupCodes = await Promise.all(plainBackupCodes.map((c) => hashPassword(c)));

    await prisma.user.update({
      where: { id: user.id },
      data: {
        twoFactorEnabled: true,
        twoFactorBackupCodes: hashedBackupCodes,
      },
    });

    // Revoke old unverified session and issue new 2FA-verified session
    await prisma.session.update({
      where: { id: user.sessionId },
      data: { revokedAt: new Date() },
    });

    const ip = getClientIp(req.headers);
    await createSessionAndCookies({
      userId: dbUser.id,
      role: dbUser.role,
      status: dbUser.status,
      twoFactorVerified: true,
      ipAddress: ip,
      userAgent: req.headers.get('user-agent') || undefined,
    });

    await writeAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'TWO_FACTOR_ENABLED',
      targetType: 'User',
      targetId: user.id,
      ipAddress: ip,
    });

    return NextResponse.json({
      enabled: true,
      backupCodes: plainBackupCodes,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// Disable 2FA (only permitted for regular MEMBER; admins cannot disable mandatory 2FA)
export async function DELETE(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const user = await getAuthenticatedUser(req);
  if (!user) return jsonError('Unauthorized', 401);

  if (isAdminRole(user.role)) {
    return jsonError('Two-factor authentication is mandatory for all administrators', 403);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      twoFactorEnabled: false,
      twoFactorSecretEnc: null,
      twoFactorBackupCodes: [],
    },
  });

  await writeAuditLog({
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'TWO_FACTOR_DISABLED',
    ipAddress: getClientIp(req.headers),
  });

  return NextResponse.json({ enabled: false });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { registerSchema } from '@/lib/validators';
import { encryptSensitive, generateSecureToken, hashPassword, sha256 } from '@/lib/crypto';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { verifyCaptchaToken } from '@/lib/captcha';
import { sendEmail } from '@/lib/notifications';
import { writeAuditLog } from '@/lib/audit';
import { enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';
import { env } from '@/lib/env';

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(req.headers);
  const ua = req.headers.get('user-agent') || undefined;

  try {
    const rate = await checkRateLimit(`register:${ip}`, 5, 3600, 3600);
    if (!rate.allowed) {
      return jsonError('Too many registration attempts. Please try again later.', 429);
    }

    const body = await req.json();
    const data = registerSchema.parse(body);

    const captchaOk = await verifyCaptchaToken(data.captchaToken, ip);
    if (!captchaOk) {
      return jsonError('CAPTCHA verification failed', 400);
    }

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      // Return generic success message to prevent account enumeration
      return NextResponse.json({
        message: 'If this email is eligible, a verification link has been sent.',
      });
    }

    const passwordHash = await hashPassword(data.password);
    const phoneEncrypted = data.phone ? encryptSensitive(data.phone) : null;

    const user = await prisma.user.create({
      data: {
        email: data.email,
        name: data.name,
        passwordHash,
        phoneEncrypted,
        role: 'MEMBER',
        status: 'PENDING_EMAIL',
      },
    });

    const rawToken = generateSecureToken(32);
    await prisma.verificationToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawToken),
        type: 'EMAIL_VERIFY',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const verifyUrl = `${env.appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    await sendEmail({
      to: user.email,
      subject: `Verify your email for ${env.churchName}`,
      text: `Welcome ${user.name},\n\nPlease verify your email address by opening this link:\n${verifyUrl}\n\nAfter verification, a church administrator will review and approve your membership access.`,
      html: `<p>Welcome ${user.name},</p><p>Please verify your email address by clicking the link below:</p><p><a href="${verifyUrl}">Verify Email Address</a></p><p>After verification, a church administrator will review and approve your membership access.</p>`,
    });

    await writeAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: 'MEMBER',
      action: 'MEMBER_REGISTERED',
      targetType: 'User',
      targetId: user.id,
      ipAddress: ip,
      userAgent: ua,
    });

    return NextResponse.json(
      {
        message: 'Registration submitted. Check your email to verify your address before admin approval.',
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

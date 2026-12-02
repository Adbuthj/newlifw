import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMember } from '@/lib/auth';
import { changePasswordSchema, profileUpdateSchema } from '@/lib/validators';
import { encryptSensitive, hashPassword, verifyPassword } from '@/lib/crypto';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';

export async function PATCH(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  try {
    const body = await req.json();
    const data = profileUpdateSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: member.id },
      data: {
        name: data.name,
        phoneEncrypted: data.phone ? encryptSensitive(data.phone) : null,
        ...(data.notifyEmail !== undefined ? { notifyEmail: data.notifyEmail } : {}),
        ...(data.notifySms !== undefined ? { notifySms: data.notifySms } : {}),
        ...(data.notifyWhatsapp !== undefined ? { notifyWhatsapp: data.notifyWhatsapp } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        notifyEmail: true,
        notifySms: true,
        notifyWhatsapp: true,
      },
    });

    await writeAuditLog({
      actorId: member.id,
      actorEmail: member.email,
      actorRole: member.role,
      action: 'PROFILE_UPDATED',
      targetType: 'User',
      targetId: member.id,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  try {
    const body = await req.json();
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);

    const dbUser = await prisma.user.findUnique({ where: { id: member.id } });
    if (!dbUser) return jsonError('User not found', 404);

    const ok = await verifyPassword(currentPassword, dbUser.passwordHash);
    if (!ok) {
      return jsonError('Current password is incorrect', 400);
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: member.id },
        data: { passwordHash },
      }),
      // Revoke all other sessions on password change
      prisma.session.updateMany({
        where: { userId: member.id, id: { not: member.sessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await writeAuditLog({
      actorId: member.id,
      actorEmail: member.email,
      actorRole: member.role,
      action: 'PASSWORD_CHANGED',
      targetType: 'User',
      targetId: member.id,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';
import { adminMemberActionSchema } from '@/lib/validators';
import { hashPassword } from '@/lib/crypto';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { sendEmail } from '@/lib/notifications';
import { env } from '@/lib/env';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const { id } = await params;
  const ip = getClientIp(req.headers);

  try {
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return jsonError('Member not found', 404);

    const body = await req.json();
    const { action, newPassword } = adminMemberActionSchema.parse(body);

    const isSuperAdmin = auth.user.role === 'SUPER_ADMIN';
    const targetIsAdmin = target.role === 'CONTENT_ADMIN' || target.role === 'SUPER_ADMIN';

    // Only SUPER_ADMIN can manage other admins or change roles
    if (
      (targetIsAdmin ||
        action === 'PROMOTE_CONTENT_ADMIN' ||
        action === 'PROMOTE_SUPER_ADMIN' ||
        action === 'DEMOTE_MEMBER') &&
      !isSuperAdmin
    ) {
      await writeAuditLog({
        actorId: auth.user.id,
        actorEmail: auth.user.email,
        actorRole: auth.user.role,
        action: 'ADMIN_PRIVILEGE_ESCALATION_BLOCKED',
        targetType: 'User',
        targetId: id,
        severity: 'ALERT',
        ipAddress: ip,
      });
      return jsonError('Only Super Admins can manage admin accounts or roles', 403);
    }

    if (target.id === auth.user.id && (action === 'SUSPEND' || action === 'DEMOTE_MEMBER')) {
      return jsonError('You cannot suspend or demote your own account', 400);
    }

    switch (action) {
      case 'APPROVE': {
        await prisma.user.update({
          where: { id },
          data: {
            status: 'APPROVED',
            approvedAt: new Date(),
            approvedById: auth.user.id,
          },
        });
        await sendEmail({
          to: target.email,
          subject: `Membership Approved - ${env.churchName}`,
          text: `Hello ${target.name},\n\nYour membership account at ${env.churchName} has been approved! You can now sign in at ${env.appUrl}/login.`,
        });
        break;
      }
      case 'SUSPEND': {
        await prisma.$transaction([
          prisma.user.update({ where: { id }, data: { status: 'SUSPENDED' } }),
          prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }),
        ]);
        break;
      }
      case 'REACTIVATE': {
        await prisma.user.update({
          where: { id },
          data: { status: 'APPROVED', failedLoginAttempts: 0, lockedUntil: null },
        });
        break;
      }
      case 'RESET_PASSWORD': {
        if (!newPassword) {
          return jsonError('newPassword is required for RESET_PASSWORD', 400);
        }
        const passwordHash = await hashPassword(newPassword);
        await prisma.$transaction([
          prisma.user.update({
            where: { id },
            data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
          }),
          prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }),
        ]);
        break;
      }
      case 'PROMOTE_CONTENT_ADMIN': {
        await prisma.user.update({ where: { id }, data: { role: 'CONTENT_ADMIN' } });
        break;
      }
      case 'PROMOTE_SUPER_ADMIN': {
        await prisma.user.update({ where: { id }, data: { role: 'SUPER_ADMIN' } });
        break;
      }
      case 'DEMOTE_MEMBER': {
        await prisma.user.update({ where: { id }, data: { role: 'MEMBER' } });
        break;
      }
    }

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `MEMBER_${action}`,
      targetType: 'User',
      targetId: id,
      details: { targetEmail: target.email },
      severity: action.includes('PROMOTE') || action === 'DEMOTE_MEMBER' ? 'ALERT' : 'INFO',
      ipAddress: ip,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req, ['SUPER_ADMIN']);
  if ('error' in auth) return auth.error;

  const { id } = await params;

  if (id === auth.user.id) {
    return jsonError('You cannot delete your own account', 400);
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return jsonError('User not found', 404);

  await prisma.user.delete({ where: { id } });

  await writeAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: 'MEMBER_DELETED',
    targetType: 'User',
    targetId: id,
    details: { deletedEmail: target.email, deletedRole: target.role },
    severity: 'ALERT',
    ipAddress: getClientIp(req.headers),
  });

  return NextResponse.json({ deleted: true });
}

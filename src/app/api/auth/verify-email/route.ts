import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sha256 } from '@/lib/crypto';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { jsonError } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const { token } = (await req.json().catch(() => ({}))) as { token?: string };

  if (!token || typeof token !== 'string') {
    return jsonError('Verification token is required', 400);
  }

  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });

  if (!record || record.type !== 'EMAIL_VERIFY' || record.usedAt || record.expiresAt < new Date()) {
    return jsonError('Verification link is invalid or has expired', 400);
  }

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: {
        emailVerifiedAt: new Date(),
        status: record.user.status === 'PENDING_EMAIL' ? 'PENDING_APPROVAL' : record.user.status,
      },
    }),
  ]);

  await writeAuditLog({
    actorId: record.userId,
    actorEmail: record.user.email,
    actorRole: record.user.role,
    action: 'EMAIL_VERIFIED',
    targetType: 'User',
    targetId: record.userId,
    ipAddress: ip,
  });

  return NextResponse.json({
    message: 'Email verified! An administrator will review and approve your membership shortly.',
  });
}

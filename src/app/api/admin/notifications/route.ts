import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin } from '@/lib/api-helpers';
import { LOGIN_NOTIFICATION_ACTIONS } from '@/lib/notifications';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const notifications = await prisma.auditLog.findMany({
    where: {
      action: { in: [...LOGIN_NOTIFICATION_ACTIONS] },
    },
    orderBy: { createdAt: 'desc' },
    take: 25,
    select: {
      id: true,
      actorEmail: true,
      actorRole: true,
      action: true,
      ipAddress: true,
      userAgent: true,
      severity: true,
      details: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ notifications });
}

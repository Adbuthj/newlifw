import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const [
    totalMembers,
    pendingApproval,
    totalMedia,
    upcomingMeetings,
    recentUploads,
    recentLogs,
  ] = await Promise.all([
    prisma.user.count({ where: { status: 'APPROVED' } }),
    prisma.user.count({ where: { status: 'PENDING_APPROVAL' } }),
    prisma.mediaItem.count(),
    prisma.meeting.findMany({
      where: {
        status: { in: ['SCHEDULED', 'LIVE'] },
        scheduledAt: { gte: new Date(Date.now() - 3 * 60 * 60 * 1000) },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 5,
      select: {
        id: true,
        title: true,
        scheduledAt: true,
        status: true,
        provider: true,
        audience: true,
      },
    }),
    prisma.mediaItem.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        title: true,
        type: true,
        category: true,
        createdAt: true,
        album: { select: { title: true } },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 12,
      select: {
        id: true,
        actorEmail: true,
        actorRole: true,
        action: true,
        targetType: true,
        targetId: true,
        severity: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    stats: {
      totalMembers,
      pendingApproval,
      totalMedia,
      upcomingMeetingsCount: upcomingMeetings.length,
    },
    upcomingMeetings,
    recentUploads,
    recentLogs,
  });
}

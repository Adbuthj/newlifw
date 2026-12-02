import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminRole, requireMember } from '@/lib/auth';
import { jsonError } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  const isAdmin = isAdminRole(member.role);

  const meetings = await prisma.meeting.findMany({
    where: {
      status: { in: ['SCHEDULED', 'LIVE'] },
      OR: [
        { audience: 'ALL_MEMBERS' },
        ...(isAdmin ? [{ audience: 'ADMINS_ONLY' as const }] : []),
        {
          audience: 'SELECTED_MEMBERS',
          invites: { some: { userId: member.id } },
        },
      ],
    },
    orderBy: { scheduledAt: 'asc' },
    select: {
      id: true,
      title: true,
      description: true,
      scheduledAt: true,
      durationMinutes: true,
      provider: true,
      status: true,
      audience: true,
      isLocked: true,
      waitingRoom: true,
      chatEnabled: true,
      recordingEnabled: true,
      recordingActive: true,
      host: { select: { name: true } },
    },
  });

  return NextResponse.json({ meetings });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError } from '@/lib/api-helpers';
import { meetingCreateSchema } from '@/lib/validators';
import { generateRoomId } from '@/lib/crypto';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const meetings = await prisma.meeting.findMany({
    orderBy: { scheduledAt: 'desc' },
    include: {
      host: { select: { id: true, name: true } },
      _count: { select: { participants: true, invites: true } },
    },
  });

  return NextResponse.json({ meetings });
}

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  try {
    const body = await req.json();
    const data = meetingCreateSchema.parse(body);

    const roomId = generateRoomId();

    const meeting = await prisma.meeting.create({
      data: {
        title: data.title,
        description: data.description || null,
        scheduledAt: new Date(data.scheduledAt),
        durationMinutes: data.durationMinutes,
        roomId,
        provider: data.provider,
        fallbackUrl: data.fallbackUrl || null,
        audience: data.audience,
        waitingRoom: data.waitingRoom,
        chatEnabled: data.chatEnabled,
        recordingEnabled: data.recordingEnabled,
        hostId: auth.user.id,
        invites:
          data.audience === 'SELECTED_MEMBERS' && data.invitedUserIds.length > 0
            ? {
                createMany: {
                  data: data.invitedUserIds.map((userId) => ({ userId })),
                  skipDuplicates: true,
                },
              }
            : undefined,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: 'MEETING_CREATED',
      targetType: 'Meeting',
      targetId: meeting.id,
      details: { title: meeting.title, audience: meeting.audience, provider: meeting.provider },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ meeting }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';
import { muteLiveKitParticipant, removeLiveKitParticipant } from '@/lib/meetings';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';

const controlSchema = z.object({
  action: z.enum([
    'START_MEETING',
    'END_MEETING',
    'LOCK_ROOM',
    'UNLOCK_ROOM',
    'MUTE_PARTICIPANT',
    'MUTE_ALL',
    'REMOVE_PARTICIPANT',
    'TOGGLE_RECORDING',
  ]),
  targetUserId: z.string().cuid().optional(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const { id } = await params;
  const meeting = await prisma.meeting.findUnique({
    where: { id },
    include: {
      participants: {
        include: { user: { select: { id: true, name: true, email: true, role: true } } },
        orderBy: { joinedAt: 'asc' },
      },
    },
  });

  if (!meeting) return jsonError('Meeting not found', 404);
  return NextResponse.json({ meeting });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const { id } = await params;

  try {
    const meeting = await prisma.meeting.findUnique({ where: { id } });
    if (!meeting) return jsonError('Meeting not found', 404);

    const body = await req.json();
    const { action, targetUserId } = controlSchema.parse(body);

    switch (action) {
      case 'START_MEETING':
        await prisma.meeting.update({
          where: { id },
          data: { status: 'LIVE', startedAt: new Date() },
        });
        break;
      case 'END_MEETING':
        await prisma.meeting.update({
          where: { id },
          data: { status: 'ENDED', endedAt: new Date(), recordingActive: false },
        });
        break;
      case 'LOCK_ROOM':
        await prisma.meeting.update({ where: { id }, data: { isLocked: true } });
        break;
      case 'UNLOCK_ROOM':
        await prisma.meeting.update({ where: { id }, data: { isLocked: false } });
        break;
      case 'TOGGLE_RECORDING':
        if (!meeting.recordingEnabled) {
          return jsonError('Recording is not enabled for this meeting', 400);
        }
        await prisma.meeting.update({
          where: { id },
          data: { recordingActive: !meeting.recordingActive },
        });
        break;
      case 'MUTE_ALL':
        await prisma.meetingParticipant.updateMany({
          where: { meetingId: id, leftAt: null },
          data: { isMuted: true },
        });
        break;
      case 'MUTE_PARTICIPANT':
        if (!targetUserId) return jsonError('targetUserId is required', 400);
        await prisma.meetingParticipant.updateMany({
          where: { meetingId: id, userId: targetUserId },
          data: { isMuted: true },
        });
        if (meeting.provider === 'LIVEKIT') {
          await muteLiveKitParticipant(meeting.roomId, targetUserId, true).catch(() => {});
        }
        break;
      case 'REMOVE_PARTICIPANT':
        if (!targetUserId) return jsonError('targetUserId is required', 400);
        await prisma.meetingParticipant.updateMany({
          where: { meetingId: id, userId: targetUserId },
          data: { isRemoved: true, leftAt: new Date() },
        });
        if (meeting.provider === 'LIVEKIT') {
          await removeLiveKitParticipant(meeting.roomId, targetUserId).catch(() => {});
        }
        break;
    }

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: `MEETING_${action}`,
      targetType: 'Meeting',
      targetId: id,
      details: { targetUserId },
      ipAddress: getClientIp(req.headers),
    });

    const updated = await prisma.meeting.findUnique({ where: { id } });
    return NextResponse.json({ meeting: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

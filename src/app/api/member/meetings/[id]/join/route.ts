import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAdminRole, requireMember } from '@/lib/auth';
import { createJitsiJwt, createLiveKitToken } from '@/lib/meetings';
import { env } from '@/lib/env';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { enforceCsrf, jsonError } from '@/lib/api-helpers';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  const { id } = await params;

  const meeting = await prisma.meeting.findUnique({
    where: { id },
    include: { invites: { where: { userId: member.id } } },
  });

  if (!meeting) return jsonError('Meeting not found', 404);

  const isAdmin = isAdminRole(member.role);

  // Enforce audience authorization on the server
  if (meeting.audience === 'ADMINS_ONLY' && !isAdmin) {
    return jsonError('This meeting is restricted to church administrators', 403);
  }
  if (meeting.audience === 'SELECTED_MEMBERS' && !isAdmin && meeting.invites.length === 0) {
    return jsonError('You are not on the invite list for this meeting', 403);
  }

  if (meeting.status === 'CANCELLED' || meeting.status === 'ENDED') {
    return jsonError(`This meeting has ${meeting.status.toLowerCase()}`, 400);
  }

  if (meeting.isLocked && !isAdmin) {
    return jsonError('This meeting room is currently locked by the host', 423);
  }

  const existingParticipant = await prisma.meetingParticipant.findUnique({
    where: { meetingId_userId: { meetingId: meeting.id, userId: member.id } },
  });

  if (existingParticipant?.isRemoved && !isAdmin) {
    return jsonError('You have been removed from this meeting by the host', 403);
  }

  await prisma.meetingParticipant.upsert({
    where: { meetingId_userId: { meetingId: meeting.id, userId: member.id } },
    update: { joinedAt: new Date(), leftAt: null },
    create: {
      meetingId: meeting.id,
      userId: member.id,
    },
  });

  await writeAuditLog({
    actorId: member.id,
    actorEmail: member.email,
    actorRole: member.role,
    action: 'MEETING_JOINED',
    targetType: 'Meeting',
    targetId: meeting.id,
    ipAddress: getClientIp(req.headers),
  });

  if (meeting.provider === 'LIVEKIT' && env.livekitApiKey && env.livekitApiSecret) {
    const token = await createLiveKitToken({
      roomId: meeting.roomId,
      userId: member.id,
      userName: member.name,
      isModerator: isAdmin,
      chatEnabled: meeting.chatEnabled,
    });
    return NextResponse.json({
      provider: 'LIVEKIT',
      roomId: meeting.roomId,
      livekitUrl: env.livekitUrl,
      token,
      fallbackUrl: meeting.fallbackUrl,
      isModerator: isAdmin,
      meeting: {
        id: meeting.id,
        title: meeting.title,
        waitingRoom: meeting.waitingRoom,
        chatEnabled: meeting.chatEnabled,
        isLocked: meeting.isLocked,
        recordingActive: meeting.recordingActive,
      },
    });
  }

  if (meeting.provider === 'ZOOM_MEET_FALLBACK' && meeting.fallbackUrl) {
    return NextResponse.json({
      provider: 'ZOOM_MEET_FALLBACK',
      roomId: meeting.roomId,
      joinUrl: meeting.fallbackUrl,
      isModerator: isAdmin,
      meeting: {
        id: meeting.id,
        title: meeting.title,
      },
    });
  }

  // Default: Embedded Jitsi Meet with optional signed moderator JWT
  const jitsiJwt = await createJitsiJwt({
    roomId: meeting.roomId,
    userId: member.id,
    userName: member.name,
    userEmail: member.email,
    isModerator: isAdmin,
  });

  return NextResponse.json({
    provider: 'JITSI',
    roomId: meeting.roomId,
    jitsiDomain: env.jitsiDomain,
    token: jitsiJwt,
    fallbackUrl: meeting.fallbackUrl,
    isModerator: isAdmin,
    meeting: {
      id: meeting.id,
      title: meeting.title,
      waitingRoom: meeting.waitingRoom,
      chatEnabled: meeting.chatEnabled,
      isLocked: meeting.isLocked,
      recordingActive: meeting.recordingActive,
    },
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMember } from '@/lib/auth';
import { enforceCsrf, jsonError } from '@/lib/api-helpers';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  const { id } = await params;
  const participant = await prisma.meetingParticipant.findUnique({
    where: { meetingId_userId: { meetingId: id, userId: member.id } },
  });

  if (!participant) {
    return jsonError('Join the meeting first', 400);
  }

  const updated = await prisma.meetingParticipant.update({
    where: { id: participant.id },
    data: { handRaised: !participant.handRaised },
  });

  return NextResponse.json({ handRaised: updated.handRaised });
}

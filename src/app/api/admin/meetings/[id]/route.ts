import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';
import { meetingUpdateSchema } from '@/lib/validators';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const { id } = await params;

  try {
    const existing = await prisma.meeting.findUnique({ where: { id } });
    if (!existing) return jsonError('Meeting not found', 404);

    const body = await req.json();
    const data = meetingUpdateSchema.parse(body);

    const updated = await prisma.meeting.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.scheduledAt !== undefined ? { scheduledAt: new Date(data.scheduledAt) } : {}),
        ...(data.durationMinutes !== undefined ? { durationMinutes: data.durationMinutes } : {}),
        ...(data.provider !== undefined ? { provider: data.provider } : {}),
        ...(data.fallbackUrl !== undefined ? { fallbackUrl: data.fallbackUrl || null } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.audience !== undefined ? { audience: data.audience } : {}),
        ...(data.isLocked !== undefined ? { isLocked: data.isLocked } : {}),
        ...(data.waitingRoom !== undefined ? { waitingRoom: data.waitingRoom } : {}),
        ...(data.chatEnabled !== undefined ? { chatEnabled: data.chatEnabled } : {}),
        ...(data.recordingEnabled !== undefined ? { recordingEnabled: data.recordingEnabled } : {}),
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: 'MEETING_UPDATED',
      targetType: 'Meeting',
      targetId: id,
      details: { status: updated.status, isLocked: updated.isLocked },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ meeting: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const { id } = await params;
  const existing = await prisma.meeting.findUnique({ where: { id } });
  if (!existing) return jsonError('Meeting not found', 404);

  await prisma.meeting.delete({ where: { id } });

  await writeAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: 'MEETING_DELETED',
    targetType: 'Meeting',
    targetId: id,
    details: { title: existing.title },
    ipAddress: getClientIp(req.headers),
  });

  return NextResponse.json({ deleted: true });
}

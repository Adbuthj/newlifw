import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';
import { announcementUpdateSchema } from '@/lib/validators';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const { id } = await params;

  try {
    const existing = await prisma.announcement.findUnique({ where: { id } });
    if (!existing) return jsonError('Announcement not found', 404);

    const body = await req.json();
    const data = announcementUpdateSchema.parse(body);

    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.pinned !== undefined ? { pinned: data.pinned } : {}),
        ...(data.publishAt !== undefined ? { publishAt: new Date(data.publishAt) } : {}),
        ...(data.expiresAt !== undefined
          ? { expiresAt: data.expiresAt ? new Date(data.expiresAt) : null }
          : {}),
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: 'ANNOUNCEMENT_UPDATED',
      targetType: 'Announcement',
      targetId: id,
      details: { title: updated.title, pinned: updated.pinned },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ announcement: updated });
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

  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) return jsonError('Announcement not found', 404);

  await prisma.announcement.delete({ where: { id } });

  await writeAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: 'ANNOUNCEMENT_DELETED',
    targetType: 'Announcement',
    targetId: id,
    details: { title: existing.title },
    ipAddress: getClientIp(req.headers),
  });

  return NextResponse.json({ deleted: true });
}

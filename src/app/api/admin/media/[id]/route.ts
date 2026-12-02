import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';
import { mediaMetadataUpdateSchema } from '@/lib/validators';
import { deletePrivateMediaObject } from '@/lib/storage';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const { id } = await params;

  try {
    const existing = await prisma.mediaItem.findUnique({ where: { id } });
    if (!existing) return jsonError('Media item not found', 404);

    const body = await req.json();
    const data = mediaMetadataUpdateSchema.parse(body);

    const updated = await prisma.mediaItem.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description ?? null,
        albumId: existing.type === 'IMAGE' ? data.albumId ?? null : null,
        category: existing.type === 'VIDEO' ? data.category ?? existing.category : null,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: 'MEDIA_UPDATED',
      targetType: 'MediaItem',
      targetId: id,
      details: { title: updated.title },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ media: updated });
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

  const existing = await prisma.mediaItem.findUnique({ where: { id } });
  if (!existing) return jsonError('Media item not found', 404);

  await deletePrivateMediaObject(existing.s3Key);
  await prisma.mediaItem.delete({ where: { id } });

  await writeAuditLog({
    actorId: auth.user.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: 'MEDIA_DELETED',
    targetType: 'MediaItem',
    targetId: id,
    details: { title: existing.title, s3Key: existing.s3Key },
    ipAddress: getClientIp(req.headers),
  });

  return NextResponse.json({ deleted: true });
}

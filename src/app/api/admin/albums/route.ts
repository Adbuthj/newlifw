import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError } from '@/lib/api-helpers';
import { albumCreateSchema } from '@/lib/validators';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const albums = await prisma.album.findMany({
    orderBy: { eventDate: 'desc' },
    include: {
      _count: { select: { media: true } },
    },
  });

  return NextResponse.json({ albums });
}

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  try {
    const body = await req.json();
    const data = albumCreateSchema.parse(body);
    const baseSlug = data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug || 'album'}-${crypto.randomBytes(3).toString('hex')}`;

    const album = await prisma.album.create({
      data: {
        title: data.title,
        slug,
        description: data.description || null,
        eventDate: new Date(data.eventDate),
        createdById: auth.user.id,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: 'ALBUM_CREATED',
      targetType: 'Album',
      targetId: album.id,
      details: { title: album.title },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ album }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

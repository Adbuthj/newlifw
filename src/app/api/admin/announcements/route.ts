import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError } from '@/lib/api-helpers';
import { announcementCreateSchema } from '@/lib/validators';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const announcements = await prisma.announcement.findMany({
    orderBy: [{ pinned: 'desc' }, { publishAt: 'desc' }],
    include: {
      author: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ announcements });
}

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  try {
    const body = await req.json();
    const data = announcementCreateSchema.parse(body);

    const announcement = await prisma.announcement.create({
      data: {
        title: data.title,
        content: data.content,
        pinned: data.pinned,
        publishAt: data.publishAt ? new Date(data.publishAt) : new Date(),
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        authorId: auth.user.id,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: 'ANNOUNCEMENT_CREATED',
      targetType: 'Announcement',
      targetId: announcement.id,
      details: { title: announcement.title, pinned: announcement.pinned },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ announcement }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

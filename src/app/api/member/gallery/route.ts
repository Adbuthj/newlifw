import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMember } from '@/lib/auth';
import { getSignedInlineMediaUrl } from '@/lib/storage';
import { jsonError } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  const albumId = req.nextUrl.searchParams.get('albumId');

  const [albums, images] = await Promise.all([
    prisma.album.findMany({
      orderBy: { eventDate: 'desc' },
      include: {
        _count: { select: { media: true } },
      },
    }),
    prisma.mediaItem.findMany({
      where: {
        type: 'IMAGE',
        scanStatus: 'CLEAN',
        ...(albumId ? { albumId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        description: true,
        s3Key: true,
        albumId: true,
        createdAt: true,
        album: { select: { id: true, title: true, eventDate: true } },
      },
    }),
  ]);

  const items = await Promise.all(
    images.map(async (img) => ({
      id: img.id,
      title: img.title,
      description: img.description,
      albumId: img.albumId,
      album: img.album,
      createdAt: img.createdAt,
      streamUrl: await getSignedInlineMediaUrl(img.s3Key, 300),
    }))
  );

  return NextResponse.json({ albums, images: items });
}

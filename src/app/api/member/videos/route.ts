import { NextRequest, NextResponse } from 'next/server';
import { VideoCategory } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireMember } from '@/lib/auth';
import { getSignedInlineMediaUrl } from '@/lib/storage';
import { jsonError } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  const q = req.nextUrl.searchParams.get('q')?.trim();
  const category = req.nextUrl.searchParams.get('category') as VideoCategory | null;

  const videos = await prisma.mediaItem.findMany({
    where: {
      type: 'VIDEO',
      scanStatus: 'CLEAN',
      ...(category ? { category } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      s3Key: true,
      durationSeconds: true,
      createdAt: true,
    },
  });

  const items = await Promise.all(
    videos.map(async (v) => ({
      id: v.id,
      title: v.title,
      description: v.description,
      category: v.category,
      durationSeconds: v.durationSeconds,
      createdAt: v.createdAt,
      streamUrl: await getSignedInlineMediaUrl(v.s3Key, 600),
    }))
  );

  return NextResponse.json({ videos: items });
}

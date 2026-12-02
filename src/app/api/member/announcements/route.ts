import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMember } from '@/lib/auth';
import { jsonError } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  const now = new Date();
  const announcements = await prisma.announcement.findMany({
    where: {
      publishAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: [{ pinned: 'desc' }, { publishAt: 'desc' }],
    select: {
      id: true,
      title: true,
      content: true,
      pinned: true,
      publishAt: true,
      author: { select: { name: true } },
    },
  });

  return NextResponse.json({ announcements });
}

import { NextRequest, NextResponse } from 'next/server';
import { Role, UserStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const status = req.nextUrl.searchParams.get('status') as UserStatus | null;
  const role = req.nextUrl.searchParams.get('role') as Role | null;

  const members = await prisma.user.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(role ? { role } : {}),
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      twoFactorEnabled: true,
      emailVerifiedAt: true,
      approvedAt: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ members });
}

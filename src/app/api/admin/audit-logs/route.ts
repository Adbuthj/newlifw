import { NextRequest, NextResponse } from 'next/server';
import { AuditSeverity } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const severity = req.nextUrl.searchParams.get('severity') as AuditSeverity | null;
  const limit = Math.min(100, Number(req.nextUrl.searchParams.get('limit') || 50));

  const logs = await prisma.auditLog.findMany({
    where: severity ? { severity } : undefined,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return NextResponse.json({ logs });
}

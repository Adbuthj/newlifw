import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { clearSessionCookies, getAuthenticatedUser } from '@/lib/auth';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { enforceCsrf } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const user = await getAuthenticatedUser(req);
  if (user) {
    await prisma.session.update({
      where: { id: user.sessionId },
      data: { revokedAt: new Date() },
    });
    await writeAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'LOGOUT',
      ipAddress: getClientIp(req.headers),
    });
  }

  await clearSessionCookies();
  return NextResponse.json({ ok: true });
}

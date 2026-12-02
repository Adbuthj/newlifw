import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { decryptSensitive } from '@/lib/crypto';
import { jsonError } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedUser(req);
  if (!auth) {
    return jsonError('Unauthorized', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.id },
    select: {
      id: true,
      email: true,
      name: true,
      phoneEncrypted: true,
      role: true,
      status: true,
      twoFactorEnabled: true,
      notifyEmail: true,
      notifySms: true,
      notifyWhatsapp: true,
      createdAt: true,
    },
  });

  if (!user) return jsonError('User not found', 404);

  let phone = '';
  if (user.phoneEncrypted) {
    try {
      phone = decryptSensitive(user.phoneEncrypted);
    } catch {
      phone = '';
    }
  }

  return NextResponse.json({
    id: user.id,
    email: user.email,
    name: user.name,
    phone,
    role: user.role,
    status: user.status,
    twoFactorEnabled: user.twoFactorEnabled,
    notifyEmail: user.notifyEmail,
    notifySms: user.notifySms,
    notifyWhatsapp: user.notifyWhatsapp,
    createdAt: user.createdAt,
  });
}

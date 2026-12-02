import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { env } from '@/lib/env';
import { decryptSensitive, timingSafeEqualStr } from '@/lib/crypto';
import { sendEmail, sendSmsOrWhatsApp } from '@/lib/notifications';
import { jsonError } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  if (!token || !timingSafeEqualStr(token, env.cronSecret)) {
    return jsonError('Unauthorized cron request', 401);
  }

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const in1h = new Date(now.getTime() + 65 * 60 * 1000);

  const meetings = await prisma.meeting.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gt: now, lte: in24h },
      OR: [{ reminderSent24h: false }, { reminderSent1h: false }],
    },
    include: {
      invites: true,
    },
  });

  let sentCount = 0;

  for (const meeting of meetings) {
    const isWithin1h = meeting.scheduledAt <= in1h;
    const shouldSend1h = isWithin1h && !meeting.reminderSent1h;
    const shouldSend24h = !isWithin1h && !meeting.reminderSent24h;

    if (!shouldSend1h && !shouldSend24h) continue;

    const recipients = await prisma.user.findMany({
      where: {
        status: 'APPROVED',
        ...(meeting.audience === 'ADMINS_ONLY'
          ? { role: { in: ['CONTENT_ADMIN', 'SUPER_ADMIN'] } }
          : meeting.audience === 'SELECTED_MEMBERS'
          ? { id: { in: meeting.invites.map((i) => i.userId) } }
          : {}),
      },
      select: {
        email: true,
        name: true,
        phoneEncrypted: true,
        notifyEmail: true,
        notifySms: true,
        notifyWhatsapp: true,
      },
    });

    const whenLabel = shouldSend1h ? 'starts in about 1 hour' : 'is coming up within 24 hours';
    const joinLink = `${env.appUrl}/portal/meetings`;

    for (const user of recipients) {
      if (user.notifyEmail) {
        await sendEmail({
          to: user.email,
          subject: `Reminder: ${meeting.title} ${whenLabel}`,
          text: `Hi ${user.name},\n\n"${meeting.title}" ${whenLabel} (${meeting.scheduledAt.toUTCString()}).\n\nSign in to join: ${joinLink}`,
        }).catch(() => {});
        sentCount++;
      }

      if (user.phoneEncrypted && (user.notifySms || user.notifyWhatsapp)) {
        try {
          const phone = decryptSensitive(user.phoneEncrypted);
          const msg = `${env.churchName}: Reminder that "${meeting.title}" ${whenLabel}. Join at ${joinLink}`;
          if (user.notifySms) {
            await sendSmsOrWhatsApp({ to: phone, body: msg, channel: 'sms' });
          }
          if (user.notifyWhatsapp) {
            await sendSmsOrWhatsApp({ to: phone, body: msg, channel: 'whatsapp' });
          }
        } catch {
          // Ignore malformed phone payload
        }
      }
    }

    await prisma.meeting.update({
      where: { id: meeting.id },
      data: {
        ...(shouldSend24h ? { reminderSent24h: true } : {}),
        ...(shouldSend1h ? { reminderSent1h: true } : {}),
      },
    });
  }

  return NextResponse.json({ ok: true, remindersDispatched: sentCount });
}

import { AuditSeverity } from '@prisma/client';
import nodemailer from 'nodemailer';
import { env } from './env';
import { prisma } from './prisma';
import { writeAuditLog } from './audit';

function getTransporter() {
  if (!env.smtpHost || env.smtpHost === 'smtp.example.com' || !env.smtpUser) {
    // Safe JSON transport in local dev when SMTP is not yet configured
    return nodemailer.createTransport({ jsonTransport: true });
  }
  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<void> {
  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from: env.emailFrom,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
  if (!env.isProd && (!env.smtpHost || env.smtpHost === 'smtp.example.com')) {
    console.info('[DEV EMAIL]', { to: params.to, subject: params.subject, messageId: info.messageId });
  }
}

export async function sendSmsOrWhatsApp(params: {
  to: string;
  body: string;
  channel: 'sms' | 'whatsapp';
}): Promise<boolean> {
  if (!env.twilioAccountSid || !env.twilioAuthToken) {
    if (!env.isProd) {
      console.info(`[DEV ${params.channel.toUpperCase()}]`, { to: params.to, body: params.body });
    }
    return false;
  }

  const from = params.channel === 'whatsapp' ? env.twilioWhatsappFrom : env.twilioFromPhone;
  if (!from) return false;

  const toFormatted =
    params.channel === 'whatsapp' && !params.to.startsWith('whatsapp:')
      ? `whatsapp:${params.to}`
      : params.to;
  const fromFormatted =
    params.channel === 'whatsapp' && !from.startsWith('whatsapp:') ? `whatsapp:${from}` : from;

  const auth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64');
  const form = new URLSearchParams({
    To: toFormatted,
    From: fromFormatted,
    Body: params.body,
  });

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form,
    }
  );
  return res.ok;
}

export const LOGIN_NOTIFICATION_ACTIONS = [
  'LOGIN_SUCCESS',
  'LOGIN_2FA_SUCCESS',
  'LOGIN_2FA_CHALLENGE',
  'LOGIN_FAILED_BAD_PASSWORD',
  'LOGIN_FAILED_UNKNOWN_USER',
  'LOGIN_FAILED_CAPTCHA',
  'LOGIN_BLOCKED_LOCKED',
  'LOGIN_BLOCKED_STATUS',
  'LOGIN_RATE_LIMITED',
  'ACCOUNT_LOCKED_BRUTE_FORCE',
  'TWO_FACTOR_FAILED',
] as const;

export async function notifyAdminsOfLoginActivity(params: {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: (typeof LOGIN_NOTIFICATION_ACTIONS)[number];
  outcomeLabel: string;
  severity?: AuditSeverity;
  targetType?: string;
  targetId?: string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const severity = params.severity ?? 'INFO';

  await writeAuditLog({
    actorId: params.actorId ?? null,
    actorEmail: params.actorEmail ?? null,
    actorRole: params.actorRole ?? null,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    details: params.details,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    severity,
  });

  try {
    const admins = await prisma.user.findMany({
      where: {
        status: 'APPROVED',
        role: { in: ['SUPER_ADMIN', 'CONTENT_ADMIN'] },
      },
      select: { email: true },
    });

    const recipients = new Set(admins.map((a) => a.email));
    if (severity !== 'ALERT' && env.securityAlertEmail) {
      recipients.add(env.securityAlertEmail);
    }

    if (recipients.size === 0) return;

    const timestamp = new Date().toISOString();
    const subject = `[${env.churchName}] Login Notification: ${params.outcomeLabel}`;
    const lines = [
      `Event: ${params.outcomeLabel} (${params.action})`,
      `Account / Email: ${params.actorEmail ?? 'unknown'}`,
      `Role: ${params.actorRole ?? 'N/A'}`,
      `IP Address: ${params.ipAddress ?? 'unknown'}`,
      `User-Agent: ${params.userAgent ?? 'unknown'}`,
      `Time (UTC): ${timestamp}`,
      params.details ? `Details: ${JSON.stringify(params.details)}` : '',
      `Review audit log: ${env.appUrl}/admin/audit`,
    ].filter(Boolean);

    const text = lines.join('\n');
    await Promise.all(
      Array.from(recipients).map((to) =>
        sendEmail({ to, subject, text }).catch((err) => {
          console.error('Failed sending login notification email to admin:', to, err);
        })
      )
    );
  } catch (err) {
    console.error('Failed notifying admins of login activity:', err);
  }
}

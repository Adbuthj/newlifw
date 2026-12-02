import { AuditSeverity, Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { env } from './env';
import { sendEmail } from './notifications';

export interface AuditEntryInput {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  severity?: AuditSeverity;
}

export async function writeAuditLog(entry: AuditEntryInput): Promise<void> {
  const severity = entry.severity ?? 'INFO';
  try {
    await prisma.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        actorEmail: entry.actorEmail ?? null,
        actorRole: entry.actorRole ?? null,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        details: (entry.details as Prisma.InputJsonValue | undefined) ?? undefined,
        ipAddress: entry.ipAddress ?? null,
        userAgent: entry.userAgent?.slice(0, 300) ?? null,
        severity,
      },
    });

    if (severity === 'ALERT' && env.securityAlertEmail) {
      await sendEmail({
        to: env.securityAlertEmail,
        subject: `[SECURITY ALERT] ${env.churchName}: ${entry.action}`,
        text: [
          `Action: ${entry.action}`,
          `Actor: ${entry.actorEmail ?? 'anonymous'} (${entry.actorRole ?? 'N/A'})`,
          `IP: ${entry.ipAddress ?? 'unknown'}`,
          `Target: ${entry.targetType ?? '-'} / ${entry.targetId ?? '-'}`,
          `Details: ${JSON.stringify(entry.details ?? {})}`,
          `Time: ${new Date().toISOString()}`,
        ].join('\n'),
      }).catch((err) => console.error('Failed sending security alert email:', err));
    }
  } catch (err) {
    console.error('Failed writing audit log:', err);
  }
}

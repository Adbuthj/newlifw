import { prisma } from './prisma';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number,
  blockSeconds = 900
): Promise<RateLimitResult> {
  const now = new Date();
  const windowMs = windowSeconds * 1000;

  const existing = await prisma.rateLimitRecord.findUnique({ where: { key } });

  if (existing?.blockedUntil && existing.blockedUntil > now) {
    const retryAfterSeconds = Math.ceil((existing.blockedUntil.getTime() - now.getTime()) / 1000);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  if (!existing || now.getTime() - existing.windowStart.getTime() > windowMs) {
    await prisma.rateLimitRecord.upsert({
      where: { key },
      update: {
        count: 1,
        windowStart: now,
        blockedUntil: null,
      },
      create: {
        key,
        count: 1,
        windowStart: now,
      },
    });
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), retryAfterSeconds: 0 };
  }

  const nextCount = existing.count + 1;
  if (nextCount > maxRequests) {
    const blockedUntil = new Date(now.getTime() + blockSeconds * 1000);
    await prisma.rateLimitRecord.update({
      where: { key },
      data: { count: nextCount, blockedUntil },
    });
    return { allowed: false, remaining: 0, retryAfterSeconds: blockSeconds };
  }

  await prisma.rateLimitRecord.update({
    where: { key },
    data: { count: nextCount },
  });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - nextCount),
    retryAfterSeconds: 0,
  };
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return headers.get('x-real-ip') || '127.0.0.1';
}

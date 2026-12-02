import { NextRequest, NextResponse } from 'next/server';
import { Role } from '@prisma/client';
import { ZodError } from 'zod';
import { validateCsrfRequest } from './csrf';
import { AuthUser, requireAdmin } from './auth';
import { writeAuditLog } from './audit';
import { getClientIp } from './rate-limit';

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'Validation failed',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    );
  }
  console.error('[API Error]', err);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}

export function enforceCsrf(req: NextRequest): NextResponse | null {
  if (!validateCsrfRequest(req)) {
    return jsonError('Invalid or missing CSRF token', 403);
  }
  return null;
}

export async function authorizeAdmin(
  req: NextRequest,
  allowedRoles: Role[] = ['CONTENT_ADMIN', 'SUPER_ADMIN']
): Promise<{ user: AuthUser } | { error: NextResponse }> {
  const result = await requireAdmin(req, allowedRoles);
  if (result.reason === 'IP_BLOCKED') {
    await writeAuditLog({
      action: 'ADMIN_IP_BLOCKED',
      ipAddress: getClientIp(req.headers),
      userAgent: req.headers.get('user-agent') || undefined,
      severity: 'ALERT',
      details: { path: req.nextUrl.pathname },
    });
    return { error: jsonError('Access restricted by admin IP policy', 403) };
  }
  if (result.reason === 'UNAUTHENTICATED') {
    return { error: jsonError('Authentication required', 401) };
  }
  if (result.reason === 'FORBIDDEN') {
    await writeAuditLog({
      action: 'ADMIN_FORBIDDEN_ATTEMPT',
      ipAddress: getClientIp(req.headers),
      severity: 'ALERT',
      details: { path: req.nextUrl.pathname },
    });
    return { error: jsonError('Forbidden: insufficient privileges', 403) };
  }
  if (result.reason === 'TWO_FACTOR_REQUIRED') {
    return { error: jsonError('Two-factor authentication enrollment is required for admins', 403, { code: 'TWO_FACTOR_REQUIRED' }) };
  }
  if (!result.user) {
    return { error: jsonError('Unauthorized', 401) };
  }
  return { user: result.user };
}

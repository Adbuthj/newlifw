import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { env } from './env';
import { timingSafeEqualStr } from './crypto';

export const CSRF_COOKIE_NAME = 'nlc_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export function signCsrfToken(nonce: string): string {
  const sig = crypto.createHmac('sha256', env.csrfSecret).update(nonce).digest('base64url');
  return `${nonce}.${sig}`;
}

export function verifyCsrfTokenFormat(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig) return false;
  const expected = crypto.createHmac('sha256', env.csrfSecret).update(nonce).digest('base64url');
  return timingSafeEqualStr(sig, expected);
}

export async function issueCsrfToken(): Promise<string> {
  const nonce = crypto.randomBytes(24).toString('base64url');
  const signed = signCsrfToken(nonce);
  const cookieStore = await cookies();
  cookieStore.set(CSRF_COOKIE_NAME, signed, {
    httpOnly: false, // Must be readable by client JS to send in x-csrf-token header (double-submit)
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  });
  return signed;
}

export function validateCsrfRequest(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const cookieToken = req.cookies.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = req.headers.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken) return false;
  if (!timingSafeEqualStr(cookieToken, headerToken)) return false;

  return verifyCsrfTokenFormat(headerToken);
}

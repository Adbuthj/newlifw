import { NextResponse } from 'next/server';
import { issueCsrfToken } from '@/lib/csrf';
import { createBuiltinCaptchaChallenge } from '@/lib/captcha';
import { env } from '@/lib/env';

export async function GET() {
  const csrfToken = await issueCsrfToken();
  const captcha =
    env.captchaProvider === 'builtin' || !env.captchaSecretKey
      ? createBuiltinCaptchaChallenge()
      : null;

  return NextResponse.json({
    csrfToken,
    captchaProvider: env.captchaProvider,
    captcha,
  });
}

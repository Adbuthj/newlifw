import crypto from 'node:crypto';
import { env } from './env';
import { timingSafeEqualStr } from './crypto';

export interface BuiltinChallenge {
  question: string;
  challengeId: string;
}

export function createBuiltinCaptchaChallenge(): BuiltinChallenge {
  const a = crypto.randomInt(2, 15);
  const b = crypto.randomInt(2, 15);
  const answer = String(a + b);
  const exp = Date.now() + 5 * 60 * 1000;
  const nonce = crypto.randomBytes(8).toString('hex');
  const payload = `${nonce}.${exp}.${answer}`;
  const sig = crypto.createHmac('sha256', env.csrfSecret).update(payload).digest('base64url');
  return {
    question: `Security check: What is ${a} + ${b}?`,
    challengeId: `${nonce}.${exp}.${sig}`,
  };
}

export function verifyBuiltinCaptchaToken(token: string): boolean {
  // Format: "challengeId::answer"
  const [challengeId, answer] = token.split('::');
  if (!challengeId || !answer) return false;
  const parts = challengeId.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const payload = `${nonce}.${expStr}.${answer.trim()}`;
  const expectedSig = crypto.createHmac('sha256', env.csrfSecret).update(payload).digest('base64url');
  return timingSafeEqualStr(sig, expectedSig);
}

export async function verifyCaptchaToken(token: string, remoteIp?: string): Promise<boolean> {
  if (!token) return false;

  if (env.captchaProvider === 'builtin' || !env.captchaSecretKey) {
    return verifyBuiltinCaptchaToken(token);
  }

  if (env.captchaProvider === 'turnstile') {
    const body = new URLSearchParams({
      secret: env.captchaSecretKey,
      response: token,
      ...(remoteIp ? { remoteip: remoteIp } : {}),
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  }

  if (env.captchaProvider === 'hcaptcha') {
    const body = new URLSearchParams({
      secret: env.captchaSecretKey,
      response: token,
      ...(remoteIp ? { remoteip: remoteIp } : {}),
    });
    const res = await fetch('https://api.hcaptcha.com/siteverify', {
      method: 'POST',
      body,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  }

  return false;
}

import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { env } from './env';

export function generateTotpSecret(email: string): {
  secretBase32: string;
  otpauthUrl: string;
} {
  const totp = new OTPAuth.TOTP({
    issuer: env.churchName,
    label: email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  });

  return {
    secretBase32: totp.secret.base32,
    otpauthUrl: totp.toString(),
  };
}

export async function generateQrCodeDataUrl(otpauthUrl: string): Promise<string> {
  return QRCode.toDataURL(otpauthUrl, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
}

export function verifyTotpCode(secretBase32: string, token: string): boolean {
  const sanitized = token.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(sanitized)) return false;

  const totp = new OTPAuth.TOTP({
    issuer: env.churchName,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });

  const delta = totp.validate({ token: sanitized, window: 1 });
  return delta !== null;
}

function getEnv(name: string, fallback?: string): string {
  const val = process.env[name];
  if (val && val.length > 0) return val;
  if (fallback !== undefined) return fallback;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return '';
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  appUrl: getEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000'),
  churchName: getEnv('NEXT_PUBLIC_CHURCH_NAME', 'Christ Goriest Ministry'),

  jwtAccessSecret: getEnv('JWT_ACCESS_SECRET', 'dev-only-access-secret-change-in-production-32chars'),
  jwtRefreshSecret: getEnv('JWT_REFRESH_SECRET', 'dev-only-refresh-secret-change-in-production-32chars'),
  csrfSecret: getEnv('CSRF_SECRET', 'dev-only-csrf-secret-change-in-production-32chars'),
  dataEncryptionKey: getEnv(
    'DATA_ENCRYPTION_KEY',
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
  ),

  accessTokenTtlSeconds: Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 900),
  refreshTokenTtlSeconds: Number(process.env.REFRESH_TOKEN_TTL_SECONDS || 604800),
  inactivityTimeoutSeconds: Number(process.env.SESSION_INACTIVITY_TIMEOUT_SECONDS || 1800),

  adminIpAllowlist: (process.env.ADMIN_IP_ALLOWLIST || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  captchaProvider: (process.env.CAPTCHA_PROVIDER || 'builtin') as 'turnstile' | 'hcaptcha' | 'builtin',
  captchaSecretKey: process.env.CAPTCHA_SECRET_KEY || '',

  s3Region: getEnv('S3_REGION', 'us-east-1'),
  s3Bucket: getEnv('S3_BUCKET', 'church-portal-private-media'),
  s3Endpoint: process.env.S3_ENDPOINT || undefined,
  s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || '',
  s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
  s3ForcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  s3SignedUrlTtlSeconds: Number(process.env.S3_SIGNED_URL_TTL_SECONDS || 300),

  clamavHost: process.env.CLAMAV_HOST || '',
  clamavPort: Number(process.env.CLAMAV_PORT || 3310),

  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFrom: getEnv('EMAIL_FROM', 'Christ Goriest Ministry <noreply@christgoriestministry.example.org>'),
  securityAlertEmail: process.env.SECURITY_ALERT_EMAIL || '',

  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromPhone: process.env.TWILIO_FROM_PHONE || '',
  twilioWhatsappFrom: process.env.TWILIO_WHATSAPP_FROM || '',

  meetingProvider: (process.env.MEETING_PROVIDER || 'jitsi') as 'jitsi' | 'livekit',
  jitsiDomain: getEnv('NEXT_PUBLIC_JITSI_DOMAIN', 'https://meet.jit.si'),
  jitsiAppId: process.env.JITSI_APP_ID || '',
  jitsiAppSecret: process.env.JITSI_APP_SECRET || '',

  livekitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL || '',
  livekitApiKey: process.env.LIVEKIT_API_KEY || '',
  livekitApiSecret: process.env.LIVEKIT_API_SECRET || '',

  cronSecret: getEnv('CRON_SECRET', 'dev-cron-secret-change-me'),
};

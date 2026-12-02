import type { NextConfig } from 'next';

const s3Endpoint = process.env.S3_PUBLIC_BUCKET_HOST || 'https://*.s3.*.amazonaws.com';
const jitsiDomain = process.env.NEXT_PUBLIC_JITSI_DOMAIN || 'https://meet.jit.si';
const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL || 'wss://*.livekit.cloud';

const isProd = process.env.NODE_ENV === 'production';

const cspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${jitsiDomain} https://challenges.cloudflare.com https://hcaptcha.com https://*.hcaptcha.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${s3Endpoint} https://*.s3.amazonaws.com https://*.r2.cloudflarestorage.com`,
  `media-src 'self' blob: ${s3Endpoint} https://*.s3.amazonaws.com https://*.r2.cloudflarestorage.com`,
  `connect-src 'self' ${s3Endpoint} https://*.s3.amazonaws.com https://*.r2.cloudflarestorage.com ${jitsiDomain} ${livekitUrl} https://challenges.cloudflare.com https://hcaptcha.com`,
  `frame-src 'self' ${jitsiDomain} https://challenges.cloudflare.com https://hcaptcha.com https://*.hcaptcha.com`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProd ? ['upgrade-insecure-requests'] : []),
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: '**.r2.cloudflarestorage.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          ...(isProd
            ? [
                {
                  key: 'Strict-Transport-Security',
                  value: 'max-age=63072000; includeSubDomains; preload',
                },
              ]
            : []),
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=()',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'off',
          },
          {
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
        ],
      },
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
        ],
      },
    ];
  },
};

export default nextConfig;

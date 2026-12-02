import { NextRequest, NextResponse } from 'next/server';
import { requireMember } from '@/lib/auth';
import { jsonError } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  const member = await requireMember(req);
  if (!member) return jsonError('Unauthorized', 401);

  const key = req.nextUrl.searchParams.get('key') || 'media';
  const safeLabel = key.replace(/[^a-zA-Z0-9._/-]/g, '').slice(-42);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
    <rect width="800" height="450" fill="#e6ece7"/>
    <rect x="24" y="24" width="752" height="402" rx="16" fill="#ffffff" stroke="#a9bfa9" stroke-width="2"/>
    <text x="400" y="205" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="600" fill="#2d3f30">Private Cloud Media Placeholder</text>
    <text x="400" y="242" text-anchor="middle" font-family="monospace" font-size="14" fill="#5b7c5e">${safeLabel}</text>
    <text x="400" y="275" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" fill="#6b7280">Configure S3 credentials in .env to serve signed private media</text>
  </svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'private, no-store',
    },
  });
}

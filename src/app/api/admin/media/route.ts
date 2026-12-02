import { NextRequest, NextResponse } from 'next/server';
import { MediaType, VideoCategory } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { authorizeAdmin, enforceCsrf, handleApiError, jsonError } from '@/lib/api-helpers';
import {
  getSignedInlineMediaUrl,
  uploadPrivateMediaObject,
  validateAndPrepareUpload,
} from '@/lib/storage';
import { writeAuditLog } from '@/lib/audit';
import { getClientIp } from '@/lib/rate-limit';
import { env } from '@/lib/env';

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const typeParam = req.nextUrl.searchParams.get('type') as MediaType | null;
  const items = await prisma.mediaItem.findMany({
    where: typeParam ? { type: typeParam } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      album: { select: { id: true, title: true } },
      uploadedBy: { select: { id: true, name: true } },
    },
  });

  const mediaWithUrls = await Promise.all(
    items.map(async (item) => ({
      ...item,
      signedUrl: await getSignedInlineMediaUrl(item.s3Key, 300),
    }))
  );

  return NextResponse.json({ media: mediaWithUrls });
}

export async function POST(req: NextRequest) {
  const csrfErr = enforceCsrf(req);
  if (csrfErr) return csrfErr;

  const auth = await authorizeAdmin(req);
  if ('error' in auth) return auth.error;

  const ip = getClientIp(req.headers);

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const type = String(formData.get('type') || 'IMAGE') as MediaType;
    const title = String(formData.get('title') || '').trim();
    const description = String(formData.get('description') || '').trim() || null;
    const albumId = String(formData.get('albumId') || '').trim() || null;
    const categoryRaw = String(formData.get('category') || '').trim();
    const category = categoryRaw ? (categoryRaw as VideoCategory) : null;

    if (!(file instanceof File)) {
      return jsonError('Media file is required', 400);
    }
    if (title.length < 2 || title.length > 150) {
      return jsonError('Title must be between 2 and 150 characters', 400);
    }
    if (type !== 'IMAGE' && type !== 'VIDEO') {
      return jsonError('Invalid media type', 400);
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    let validated;
    try {
      validated = await validateAndPrepareUpload(buffer, type);
    } catch (validationErr) {
      const msg = validationErr instanceof Error ? validationErr.message : 'Invalid file';
      if (msg.includes('Security scan')) {
        await writeAuditLog({
          actorId: auth.user.id,
          actorEmail: auth.user.email,
          actorRole: auth.user.role,
          action: 'MALWARE_UPLOAD_BLOCKED',
          details: { reason: msg, title },
          ipAddress: ip,
          severity: 'ALERT',
        });
      }
      return jsonError(msg, 400);
    }

    if (env.s3AccessKeyId && env.s3SecretAccessKey) {
      await uploadPrivateMediaObject({
        s3Key: validated.s3Key,
        body: buffer,
        contentType: validated.safeMime,
      });
    }

    const created = await prisma.mediaItem.create({
      data: {
        type,
        title,
        description,
        s3Key: validated.s3Key,
        mimeType: validated.safeMime,
        sizeBytes: validated.sizeBytes,
        checksumSha256: validated.checksumSha256,
        albumId: type === 'IMAGE' ? albumId : null,
        category: type === 'VIDEO' ? category || 'SERMON' : null,
        scanStatus: 'CLEAN',
        uploadedById: auth.user.id,
      },
    });

    await writeAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: 'MEDIA_UPLOADED',
      targetType: 'MediaItem',
      targetId: created.id,
      details: { type: created.type, title: created.title, sizeBytes: created.sizeBytes },
      ipAddress: ip,
    });

    return NextResponse.json({ media: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

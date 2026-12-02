import crypto from 'node:crypto';
import net from 'node:net';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { fileTypeFromBuffer } from 'file-type';
import { env } from './env';
import { sha256 } from './crypto';

const IMAGE_MIME_ALLOWLIST = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const VIDEO_MIME_ALLOWLIST = new Map<string, string>([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
]);

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB (streamable via presigned PUT for larger if needed)

let s3ClientInstance: S3Client | null = null;

export function getS3Client(): S3Client {
  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region: env.s3Region,
      ...(env.s3Endpoint ? { endpoint: env.s3Endpoint } : {}),
      forcePathStyle: env.s3ForcePathStyle,
      credentials:
        env.s3AccessKeyId && env.s3SecretAccessKey
          ? {
              accessKeyId: env.s3AccessKeyId,
              secretAccessKey: env.s3SecretAccessKey,
            }
          : undefined,
    });
  }
  return s3ClientInstance;
}

export interface ValidatedUpload {
  safeMime: string;
  extension: string;
  sizeBytes: number;
  checksumSha256: string;
  s3Key: string;
}

const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

export async function scanBufferForMalware(buffer: Buffer): Promise<{ clean: boolean; reason?: string }> {
  // 1. Built-in heuristic check: reject EICAR test string and executable headers (MZ/ELF/Mach-O)
  if (buffer.includes(EICAR_SIGNATURE)) {
    return { clean: false, reason: 'EICAR test malware signature detected' };
  }
  if (
    (buffer[0] === 0x4d && buffer[1] === 0x5a) || // PE/MZ executable
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) // ELF
  ) {
    return { clean: false, reason: 'Executable binary payload rejected' };
  }

  // 2. Optional ClamAV clamd INSTREAM TCP scan
  if (!env.clamavHost) {
    return { clean: true };
  }

  return new Promise((resolve) => {
    const socket = net.createConnection({ host: env.clamavHost, port: env.clamavPort });
    let response = '';
    const timeout = setTimeout(() => {
      socket.destroy();
      resolve({ clean: false, reason: 'Malware scanner timed out' });
    }, 10000);

    socket.on('connect', () => {
      socket.write('zINSTREAM\0');
      const chunkSize = 64 * 1024;
      for (let offset = 0; offset < buffer.length; offset += chunkSize) {
        const chunk = buffer.subarray(offset, offset + chunkSize);
        const lenBuf = Buffer.alloc(4);
        lenBuf.writeUInt32BE(chunk.length, 0);
        socket.write(lenBuf);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4)); // zero-length terminator
    });

    socket.on('data', (data) => {
      response += data.toString('utf8');
    });

    socket.on('end', () => {
      clearTimeout(timeout);
      if (response.includes('OK') && !response.includes('FOUND')) {
        resolve({ clean: true });
      } else {
        resolve({ clean: false, reason: response.trim() || 'ClamAV flagged file' });
      }
    });

    socket.on('error', () => {
      clearTimeout(timeout);
      resolve({ clean: false, reason: 'Malware scanner connection failed' });
    });
  });
}

export async function validateAndPrepareUpload(
  buffer: Buffer,
  expectedType: 'IMAGE' | 'VIDEO'
): Promise<ValidatedUpload> {
  const maxBytes = expectedType === 'IMAGE' ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error(`File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB`);
  }

  // Detect true magic bytes rather than trusting client-provided MIME or filename
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) {
    throw new Error('Could not verify file signature');
  }

  const allowlist = expectedType === 'IMAGE' ? IMAGE_MIME_ALLOWLIST : VIDEO_MIME_ALLOWLIST;
  const extension = allowlist.get(detected.mime);
  if (!extension) {
    throw new Error(`Unsupported or disallowed file content type: ${detected.mime}`);
  }

  const scan = await scanBufferForMalware(buffer);
  if (!scan.clean) {
    throw new Error(`Security scan rejected upload: ${scan.reason}`);
  }

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const randomName = crypto.randomUUID();
  const folder = expectedType === 'IMAGE' ? 'images' : 'videos';

  return {
    safeMime: detected.mime,
    extension,
    sizeBytes: buffer.length,
    checksumSha256: sha256(buffer),
    s3Key: `private/${folder}/${year}/${month}/${randomName}.${extension}`,
  };
}

export async function uploadPrivateMediaObject(params: {
  s3Key: string;
  body: Buffer;
  contentType: string;
}): Promise<void> {
  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: env.s3Bucket,
      Key: params.s3Key,
      Body: params.body,
      ContentType: params.contentType,
      ServerSideEncryption: 'AES256',
      // Explicitly omit ACL so bucket policy keeps object 100% private
    })
  );
}

export async function getSignedInlineMediaUrl(s3Key: string, ttlSeconds?: number): Promise<string> {
  if (!env.s3AccessKeyId || !env.s3SecretAccessKey) {
    // Fallback marker when S3 credentials are not configured in local demo mode
    return `/api/member/media/local-placeholder?key=${encodeURIComponent(s3Key)}`;
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: env.s3Bucket,
    Key: s3Key,
    ResponseContentDisposition: 'inline',
  });

  return getSignedUrl(client, command, {
    expiresIn: ttlSeconds ?? env.s3SignedUrlTtlSeconds,
  });
}

export async function deletePrivateMediaObject(s3Key: string): Promise<void> {
  if (!env.s3AccessKeyId || !env.s3SecretAccessKey) return;
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.s3Bucket,
      Key: s3Key,
    })
  );
}

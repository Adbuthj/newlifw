#!/usr/bin/env tsx
/**
 * Automated database backup script.
 * Runs pg_dump and optionally uploads the compressed dump to S3.
 * Schedule with cron: 0 2 * * * cd /app && npx tsx scripts/backup-database.ts
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const DATABASE_URL = process.env.DATABASE_URL || '';
const BACKUP_DIR = process.env.BACKUP_DIR || './backups';
const S3_BUCKET = process.env.S3_BUCKET || '';
const S3_PREFIX = process.env.BACKUP_S3_PREFIX || 'db-backups/';

async function run() {
  if (!DATABASE_URL) { console.error('DATABASE_URL is not set'); process.exit(1); }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `backup-${timestamp}.sql.gz`;
  const filepath = path.join(BACKUP_DIR, filename);

  console.log(`📦  Running pg_dump → ${filepath}`);
  execSync(`pg_dump "${DATABASE_URL}" | gzip > "${filepath}"`, { stdio: 'inherit' });
  console.log('  ✅ Dump complete');

  if (S3_BUCKET && process.env.S3_ACCESS_KEY_ID) {
    const s3 = new S3Client({
      region: process.env.S3_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    });
    const body = fs.readFileSync(filepath);
    await s3.send(new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: `${S3_PREFIX}${filename}`,
      Body: body,
      ContentType: 'application/gzip',
      ServerSideEncryption: 'AES256',
    }));
    console.log(`  ☁️  Uploaded to s3://${S3_BUCKET}/${S3_PREFIX}${filename}`);
  }

  // Prune local backups older than 30 days
  const files = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('backup-') && f.endsWith('.sql.gz'));
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  for (const f of files) {
    const fPath = path.join(BACKUP_DIR, f);
    if (fs.statSync(fPath).mtimeMs < cutoff) {
      fs.unlinkSync(fPath);
      console.log(`  🗑️  Pruned old backup: ${f}`);
    }
  }

  console.log('🎉  Backup finished.');
}

run().catch(e => { console.error(e); process.exit(1); });

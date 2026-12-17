import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type pg from 'pg';

export interface StoredObjectMeta {
  objectKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  provider: 'r2' | 's3' | 'local';
  publicUrl: string;
  uploadedBy: string;
  createdAt: string;
}

export interface StorageContext {
  pgPool: pg.Pool | null;
  dataDir: string;
  writeManagedFile: (filePath: string, content: string, kvKey?: string, mode?: number) => void;
}

function getUploadsDir(dataDir: string): string {
  const dir = path.resolve(dataDir, 'uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  return dir;
}

function getStorageIndexFile(dataDir: string): string {
  return path.resolve(dataDir, 'himara-storage-objects.json');
}

export function isR2Configured(): boolean {
  return Boolean(
    (process.env.R2_ENDPOINT || '').trim() &&
      (process.env.R2_BUCKET || '').trim() &&
      (process.env.R2_ACCESS_KEY_ID || '').trim() &&
      (process.env.R2_SECRET_ACCESS_KEY || '').trim()
  );
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

async function uploadToR2S3Compatible(params: {
  objectKey: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<string> {
  const endpointRaw = (process.env.R2_ENDPOINT || '').trim().replace(/\/$/, '');
  const bucket = (process.env.R2_BUCKET || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const publicBase = (process.env.R2_PUBLIC_URL || '').trim().replace(/\/$/, '');

  const parsedEndpoint = new URL(endpointRaw);
  const host = parsedEndpoint.host;
  const region = 'auto';
  const service = 's3';
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const canonicalUri = `/${encodeURIComponent(bucket)}/${encodeURIComponent(params.objectKey)}`;
  const payloadHash = sha256Hex(params.buffer);

  const canonicalHeaders =
    `content-type:${params.mimeType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const targetUrl = `${parsedEndpoint.origin}${canonicalUri}`;
  const resp = await fetch(targetUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': params.mimeType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: new Uint8Array(params.buffer),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Upload Cloudflare R2 refusé (${resp.status}) : ${errText.slice(0, 180)}`);
  }

  return publicBase
    ? `${publicBase}/${encodeURIComponent(params.objectKey)}`
    : `/api/storage/objects/${encodeURIComponent(params.objectKey)}`;
}

export function sanitizeStorageKey(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  if (!clean || clean.startsWith('.')) {
    return `obj-${Date.now()}`;
  }
  return clean.slice(0, 120);
}

export function listStoredObjects(ctx: StorageContext): StoredObjectMeta[] {
  try {
    const indexPath = getStorageIndexFile(ctx.dataDir);
    if (!fs.existsSync(indexPath)) return [];
    const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
    return Array.isArray(parsed) ? (parsed as StoredObjectMeta[]) : [];
  } catch {
    return [];
  }
}

export function validateFileMagicBytes(buffer: Buffer, claimedMime: string): boolean {
  if (buffer.length < 4) return false;
  const b0 = buffer[0];
  const b1 = buffer[1];
  const b2 = buffer[2];
  const b3 = buffer[3];

  const isJpeg = b0 === 0xff && b1 === 0xd8 && b2 === 0xff;
  const isPng =
    buffer.length >= 8 &&
    b0 === 0x89 &&
    b1 === 0x50 &&
    b2 === 0x4e &&
    b3 === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  const isGif =
    buffer.length >= 6 &&
    (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' ||
      buffer.subarray(0, 6).toString('ascii') === 'GIF89a');
  const isPdf = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  const isZip =
    (b0 === 0x50 && b1 === 0x4b && b2 === 0x03 && b3 === 0x04) ||
    (b0 === 0x50 && b1 === 0x4b && b2 === 0x05 && b3 === 0x06);

  const mime = claimedMime.toLowerCase();
  if (mime === 'image/jpeg' || mime === 'image/jpg') return isJpeg;
  if (mime === 'image/png') return isPng;
  if (mime === 'image/webp') return isWebp;
  if (mime === 'image/gif') return isGif;
  if (mime === 'application/pdf') return isPdf;
  if (
    mime === 'application/zip' ||
    mime === 'application/vnd.android.package-archive' ||
    mime === 'application/epub+zip'
  ) {
    return isZip;
  }
  if (mime === 'text/plain') {
    const sample = buffer.subarray(0, 512).toString('utf8');
    return !/<script\b|<!doctype\s+html|<html\b/i.test(sample);
  }
  return isJpeg || isPng || isWebp || isPdf || isZip;
}

export async function storeMediaObject(
  ctx: StorageContext,
  input: {
    originalName: string;
    mimeType: string;
    base64Data: string;
    uploadedBy: string;
  }
): Promise<StoredObjectMeta> {
  const allowedMime =
    /^(image\/(jpeg|jpg|png|webp|gif)|application\/pdf|text\/plain|application\/zip|application\/vnd\.android\.package-archive|application\/epub\+zip)$/i;
  if (!allowedMime.test(input.mimeType)) {
    throw new Error(
      'Format de fichier refusé par la sécurité (formats autorisés : JPG, PNG, WebP, GIF, PDF, ZIP, EPUB, APK).'
    );
  }
  const safeMime = input.mimeType.toLowerCase();
  const cleanBase64 = input.base64Data.replace(/^data:[^;]+;base64,/i, '').trim();
  const buffer = Buffer.from(cleanBase64, 'base64');

  if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
    throw new Error('Fichier vide ou supérieur à la limite serveur de 10 Mo.');
  }

  if (!validateFileMagicBytes(buffer, safeMime)) {
    throw new Error(
      'Signature binaire du fichier non conforme au format déclaré (contrôle magic-bytes).'
    );
  }

  const ext = path.extname(input.originalName || '').replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10) || '.bin';
  const objectKey = sanitizeStorageKey(
    `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`
  );

  let provider: StoredObjectMeta['provider'] = 'local';
  let publicUrl = `/api/storage/objects/${encodeURIComponent(objectKey)}`;

  if (isR2Configured()) {
    publicUrl = await uploadToR2S3Compatible({
      objectKey,
      mimeType: safeMime,
      buffer,
    });
    provider = 'r2';
  } else {
    const uploadsDir = getUploadsDir(ctx.dataDir);
    const localTarget = path.resolve(uploadsDir, objectKey);
    if (!localTarget.startsWith(uploadsDir + path.sep)) {
      throw new Error('Chemin de stockage invalide.');
    }
    fs.writeFileSync(localTarget, buffer, { mode: 0o600 });
  }

  const meta: StoredObjectMeta = {
    objectKey,
    originalName: (input.originalName || objectKey).slice(0, 140),
    mimeType: safeMime,
    sizeBytes: buffer.length,
    provider,
    publicUrl,
    uploadedBy: input.uploadedBy || 'system',
    createdAt: new Date().toISOString(),
  };

  const current = listStoredObjects(ctx);
  current.unshift(meta);
  ctx.writeManagedFile(
    getStorageIndexFile(ctx.dataDir),
    JSON.stringify(current.slice(0, 300), null, 2),
    'himara-storage-objects.json',
    0o600
  );

  if (ctx.pgPool) {
    try {
      await ctx.pgPool.query(
        `INSERT INTO storage_objects (object_key, original_name, mime_type, size_bytes, provider, public_url, uploaded_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (object_key) DO NOTHING`,
        [
          meta.objectKey,
          meta.originalName,
          meta.mimeType,
          meta.sizeBytes,
          meta.provider,
          meta.publicUrl,
          meta.uploadedBy,
          meta.createdAt,
        ]
      );
    } catch {
      // Fallback JSON déjà enregistré
    }
  }

  return meta;
}

export function resolveLocalStoredObjectPath(
  ctx: StorageContext,
  rawKey: string
): { filePath: string; meta?: StoredObjectMeta } | null {
  const safeKey = sanitizeStorageKey(rawKey);
  if (safeKey !== rawKey) return null;
  const uploadsDir = getUploadsDir(ctx.dataDir);
  const target = path.resolve(uploadsDir, safeKey);
  if (!target.startsWith(uploadsDir + path.sep) || !fs.existsSync(target)) {
    return null;
  }
  const meta = listStoredObjects(ctx).find((o) => o.objectKey === safeKey);
  return { filePath: target, meta };
}

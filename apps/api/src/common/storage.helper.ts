/**
 * MinIO/S3 depolama yardımcısı.
 * Bucket'ı ilk kullanımda oluşturur + public-read policy uygular.
 * S3_* env değişkenlerini kullanır.
 */

import { Client } from 'minio';
import { Logger } from '@nestjs/common';

const logger = new Logger('Storage');

let client: Client | null = null;
let bucketReady = false;

function getConfig() {
  const endpoint = process.env.S3_ENDPOINT || 'http://localhost:9100';
  const url = new URL(endpoint);
  return {
    endPoint: url.hostname,
    port: url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80,
    useSSL: url.protocol === 'https:',
    accessKey: process.env.S3_ACCESS_KEY || '',
    secretKey: process.env.S3_SECRET_KEY || '',
    bucket: process.env.S3_BUCKET || 'reklamci',
    region: process.env.S3_REGION || 'us-east-1',
    publicBase: process.env.S3_PUBLIC_BASE || endpoint, // tarayıcıdan erişilecek temel URL
  };
}

function getClient(): Client {
  if (client) return client;
  const c = getConfig();
  if (!c.accessKey || !c.secretKey) {
    throw new Error('S3_ACCESS_KEY / S3_SECRET_KEY tanımlı değil — görsel depolanamaz.');
  }
  client = new Client({
    endPoint: c.endPoint,
    port: c.port,
    useSSL: c.useSSL,
    accessKey: c.accessKey,
    secretKey: c.secretKey,
    region: c.region,
  });
  return client;
}

/** Bucket yoksa oluştur + public-read policy uygula (idempotent) */
async function ensureBucket() {
  if (bucketReady) return;
  const c = getConfig();
  const cli = getClient();
  const exists = await cli.bucketExists(c.bucket).catch(() => false);
  if (!exists) {
    await cli.makeBucket(c.bucket, c.region);
    logger.log(`[storage] bucket oluşturuldu: ${c.bucket}`);
  }
  // Public read policy (görseller tarayıcıdan açılabilsin)
  const policy = {
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${c.bucket}/*`],
      },
    ],
  };
  await cli.setBucketPolicy(c.bucket, JSON.stringify(policy)).catch((err) => {
    logger.warn(`[storage] bucket policy uygulanamadı: ${err}`);
  });
  bucketReady = true;
}

/**
 * Buffer'ı bucket'a yükle, public URL döndür.
 * @param key  obje yolu (örn. "virale/abc.png")
 */
export async function uploadBuffer(
  key: string,
  buffer: Buffer,
  contentType = 'image/png',
): Promise<string> {
  const c = getConfig();
  await ensureBucket();
  const cli = getClient();
  await cli.putObject(c.bucket, key, buffer, buffer.length, {
    'Content-Type': contentType,
  });
  return `${c.publicBase.replace(/\/$/, '')}/${c.bucket}/${key}`;
}

/** Bir objeyi sil (URL'den key çıkararak) */
export async function deleteObjectByUrl(url: string): Promise<void> {
  const c = getConfig();
  const marker = `/${c.bucket}/`;
  const idx = url.indexOf(marker);
  if (idx < 0) return;
  const key = url.slice(idx + marker.length);
  const cli = getClient();
  await cli.removeObject(c.bucket, key).catch((err) => {
    logger.warn(`[storage] obje silinemedi (${key}): ${err}`);
  });
}

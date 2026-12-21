import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  CreateBucketCommand,
  HeadBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { db } from './db.js';
const Bucket = process.env.BUCKET;
if (!Bucket) throw Error('Missing bucket');
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: !!process.env.S3_ENDPOINT,
  maxAttempts: 2,
  requestHandler: { requestTimeout: 5000, connectionTimeout: 2000 },
});
export async function localBucket() {
  if (process.env.S3_ENDPOINT !== 'http://127.0.0.1:59000')
    throw Error('Local only');
  try {
    await s3.send(new HeadBucketCommand({ Bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket }));
  }
}
export async function readText(Key: string) {
  const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
  if (!Body) throw Error('Missing bytes');
  const data = await Body.transformToByteArray();
  if (!Key.endsWith('/' + createHash('sha256').update(data).digest('hex')))
    throw Error('Checksum mismatch');
  return new TextDecoder('utf-8', { fatal: true }).decode(data);
}
export async function upload(w: string, id: string, text: unknown) {
  if (
    typeof text !== 'string' ||
    !text ||
    text.includes('\0') ||
    Buffer.byteLength(text) > 65536 ||
    Buffer.from(text).toString() !== text
  )
    throw new BadRequestException();
  const Key =
    w + '/' + id + '/' + createHash('sha256').update(text).digest('hex');
  const doc = (
    await db.query(
      'SELECT object_key FROM documents WHERE workspace=$1 AND id=$2',
      [w, id],
    )
  ).rows[0];
  if (!doc) throw new NotFoundException();
  if (doc.object_key === Key) return { accepted: true };
  if (doc.object_key) throw new ConflictException();
  await s3.send(
    new PutObjectCommand({
      Bucket,
      Key,
      Body: Buffer.from(text),
      ContentType: 'text/plain',
    }),
  );
  if ((await readText(Key)) !== text) throw new ConflictException();
  const saved = await db.query(
    "UPDATE documents SET object_key=$3,bytes=$4,status='QUEUED',updated=now() WHERE workspace=$1 AND id=$2 AND object_key IS NULL",
    [w, id, Key, Buffer.byteLength(text)],
  );
  if (!saved.rowCount) return upload(w, id, text);
  return { accepted: true };
}
export async function download(w: string, id: string) {
  const Key = (
    await db.query(
      'SELECT object_key FROM documents WHERE workspace=$1 AND id=$2',
      [w, id],
    )
  ).rows[0]?.object_key;
  if (!Key) throw new NotFoundException();
  return {
    url: await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket,
        Key,
        ResponseContentDisposition: 'attachment',
      }),
      { expiresIn: 60 },
    ),
  };
}

import 'server-only';
import { randomUUID } from 'node:crypto';
import { database } from './data';
const types = new Set(['image/jpeg','image/png','image/webp']);
export class InvalidImageError extends Error {}
let initialized: Promise<unknown> | undefined;
async function ready() {
  if (!initialized) initialized = database().begin(async tx => {
    await tx`create schema if not exists levien_assets`;
    await tx`create table if not exists levien_assets.images (id uuid primary key, content_type text not null, bytes bytea not null, created_at timestamptz not null default now())`;
    await tx`revoke all on schema levien_assets from public`;
    await tx`revoke all on levien_assets.images from public`;
  }).catch(error => { initialized = undefined; throw error; });
  await initialized;
}
export async function saveImage(bytes: Buffer, contentType: string) {
  if (!types.has(contentType) || !bytes.length || bytes.length > 5 * 1024 * 1024) throw new InvalidImageError('Use a JPG, PNG, or WebP image up to 5 MB.');
  const valid = contentType === 'image/jpeg' ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : contentType === 'image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP';
  if (!valid) throw new InvalidImageError('Image contents do not match the declared type.');
  await ready(); const id = randomUUID();
  await database()`insert into levien_assets.images(id,content_type,bytes) values (${id},${contentType},${bytes})`;
  return `/api/media/${id}`;
}
export async function readImage(id: string) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return null;
  await ready(); const [row] = await database()`select content_type,bytes from levien_assets.images where id=${id}`;
  if (!row || !types.has(row.content_type)) return null;
  return { bytes: row.bytes as Buffer, contentType: row.content_type as string };
}

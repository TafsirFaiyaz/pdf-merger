import fs from 'node:fs/promises';
import { UPLOAD_TTL_MS } from '../config.js';

/** In-memory metadata for uploaded documents. Files themselves live on disk. */
const files = new Map();

export function addFile(record) {
  files.set(record.id, record);
  return record;
}

export function getFile(id) {
  return files.get(id);
}

export function listFiles() {
  return [...files.values()];
}

export async function removeFile(id) {
  const record = files.get(id);
  if (!record) {
    return false;
  }

  files.delete(id);
  const paths = new Set([record.originalPath, record.pdfPath].filter(Boolean));
  await Promise.allSettled(
    [...paths].map((filePath) => fs.rm(filePath, { force: true }))
  );
  return true;
}

export async function purgeExpired(ttl = UPLOAD_TTL_MS, now = Date.now()) {
  const expired = [...files.values()].filter(
    (record) => now - record.createdAt >= ttl
  );
  await Promise.all(expired.map((record) => removeFile(record.id)));
  return expired.length;
}

export async function removeAll() {
  const ids = [...files.keys()];
  await Promise.all(ids.map((id) => removeFile(id)));
  return ids.length;
}

export function fileCount() {
  return files.size;
}

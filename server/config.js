import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const serverDir = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = process.env.PDF_MERGER_ROOT
  ? path.resolve(process.env.PDF_MERGER_ROOT)
  : path.resolve(serverDir, '..');

const dataRoot = process.env.PDF_MERGER_DATA_DIR
  ? path.resolve(process.env.PDF_MERGER_DATA_DIR)
  : path.join(ROOT_DIR, '.data');

/** All transient uploads and converted files live here. */
export const DATA_DIR = dataRoot;
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const CONVERTED_DIR = path.join(DATA_DIR, 'converted');
export const CLIENT_DIST_DIR = path.join(ROOT_DIR, 'dist');

export const PORT = Number(process.env.PORT) || 3000;
export const HOST = process.env.PDF_MERGER_HOST || (process.env.PDF_MERGER_DESKTOP ? '127.0.0.1' : '0.0.0.0');

export const MAX_FILES_PER_MERGE = 20;
export const MAX_FILE_SIZE = 60 * 1024 * 1024;
export const UPLOAD_TTL_MS = 2 * 60 * 60 * 1000;
export const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

export const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.doc'];
export const PDF_MIME = 'application/pdf';

export function ensureDirectories() {
  return Promise.all([
    mkdir(UPLOADS_DIR, { recursive: true }),
    mkdir(CONVERTED_DIR, { recursive: true }),
  ]);
}

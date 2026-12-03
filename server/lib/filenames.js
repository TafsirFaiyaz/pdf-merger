import path from 'node:path';

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const INVALID_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001f\u007f]/g;
const MAX_FILENAME_LENGTH = 120;

/** Returns the final component of a path, stripping both Windows and POSIX separators. */
export function baseName(filename) {
  return String(filename ?? '').split(/[\\/]/).pop() ?? '';
}

export function extensionOf(filename) {
  return path.extname(baseName(filename)).toLowerCase();
}

export function stripExtension(filename) {
  const base = baseName(filename);
  const ext = path.extname(base);
  return ext ? base.slice(0, -ext.length) : base;
}

/**
 * Turn any user-supplied name into something safe to put in a
 * Content-Disposition header and on disk, while keeping it readable.
 */
export function sanitizeFilename(input, fallback = 'document.pdf') {
  let name = baseName(String(input ?? ''))
    .normalize('NFKC')
    .replace(INVALID_FILENAME_CHARS, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, '');

  if (!name) {
    name = fallback;
  }

  if (name.length > MAX_FILENAME_LENGTH) {
    const ext = path.extname(name);
    const stem = ext ? name.slice(0, -ext.length) : name;
    name = stem.slice(0, Math.max(1, MAX_FILENAME_LENGTH - ext.length)) + ext;
  }

  if (WINDOWS_RESERVED.test(name)) {
    name = `_${name}`;
  }

  return name;
}

/** Normalize a requested output name to a safe name that ends in .pdf. */
export function toPdfFilename(input, fallback = 'merged.pdf') {
  const safe = sanitizeFilename(input, fallback);
  if (safe.toLowerCase().endsWith('.pdf')) {
    return safe;
  }
  return sanitizeFilename(`${safe}.pdf`, fallback);
}

export function looksLikePdf(buffer) {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('latin1') === '%PDF-';
}

export function looksLikeZip(buffer) {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07)
  );
}

export function looksLikeOle(buffer) {
  const signature = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  return buffer.length >= 8 && signature.every((byte, index) => buffer[index] === byte);
}

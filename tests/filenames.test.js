import { describe, expect, it } from 'vitest';
import {
  baseName,
  extensionOf,
  looksLikeOle,
  looksLikePdf,
  looksLikeZip,
  sanitizeFilename,
  stripExtension,
  toPdfFilename,
} from '../server/lib/filenames.js';

describe('filename helpers', () => {
  it('extracts base names from Windows and POSIX paths', () => {
    expect(baseName('C:\\docs\\report.pdf')).toBe('report.pdf');
    expect(baseName('/home/user/report.docx')).toBe('report.docx');
    expect(baseName('report.pdf')).toBe('report.pdf');
  });

  it('reads extensions case-insensitively', () => {
    expect(extensionOf('Report.PDF')).toBe('.pdf');
    expect(extensionOf('letter.docx')).toBe('.docx');
    expect(stripExtension('letter.docx')).toBe('letter');
  });

  it('sanitizes unsafe characters and strips path traversal', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFilename('my:file?.pdf')).toBe('my-file-.pdf');
    expect(sanitizeFilename('  notes   final.pdf  ')).toBe('notes final.pdf');
    expect(sanitizeFilename('')).toBe('document.pdf');
    expect(sanitizeFilename('<>&')).toBe('--&');
  });

  it('prevents reserved Windows filenames and limits length', () => {
    expect(sanitizeFilename('CON.pdf')).toBe('_CON.pdf');
    expect(sanitizeFilename('lpt1')).toBe('_lpt1');

    const longName = `${'a'.repeat(200)}.pdf`;
    const safe = sanitizeFilename(longName);
    expect(safe.length).toBeLessThanOrEqual(120);
    expect(safe.endsWith('.pdf')).toBe(true);
  });

  it('normalizes output names to PDF', () => {
    expect(toPdfFilename('my merge')).toBe('my merge.pdf');
    expect(toPdfFilename('my merge.PDF')).toBe('my merge.PDF');
    expect(toPdfFilename('', 'merged.pdf')).toBe('merged.pdf');
    expect(toPdfFilename('../evil')).toBe('evil.pdf');
  });
});

describe('magic byte checks', () => {
  it('recognizes PDF, ZIP and OLE headers', () => {
    expect(looksLikePdf(Buffer.from('%PDF-1.7'))).toBe(true);
    expect(looksLikePdf(Buffer.from('not a pdf'))).toBe(false);
    expect(looksLikeZip(Buffer.from([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
    expect(looksLikeZip(Buffer.from('PK?'))).toBe(false);
    expect(
      looksLikeOle(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
    ).toBe(true);
    expect(looksLikeOle(Buffer.from([0xd0, 0xcf]))).toBe(false);
  });
});

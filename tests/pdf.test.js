import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { mergeDocuments } from '../server/lib/pdf.js';

async function makePdf(width, height, pageCount, label) {
  const document = await PDFDocument.create();
  for (let index = 0; index < pageCount; index += 1) {
    const page = document.addPage([width, height]);
    page.drawText(`${label} ${index + 1}`, { x: 20, y: height - 30, size: 12 });
  }
  return Buffer.from(await document.save());
}

describe('mergeDocuments', () => {
  it('merges documents in the order they are supplied', async () => {
    const first = await makePdf(200, 300, 2, 'first');
    const second = await makePdf(300, 400, 1, 'second');

    const result = await mergeDocuments([
      { bytes: first, pages: [0, 1] },
      { bytes: second, pages: [0] },
    ]);

    expect(result.pageCount).toBe(3);
    expect(result.documentCount).toBe(2);

    const merged = await PDFDocument.load(result.bytes);
    expect(merged.getPageCount()).toBe(3);
    expect(merged.getPage(0).getWidth()).toBe(200);
    expect(merged.getPage(1).getWidth()).toBe(200);
    expect(merged.getPage(2).getWidth()).toBe(300);
    expect(merged.getTitle()).toBeUndefined();
  });

  it('adds a blank page between documents when requested', async () => {
    const first = await makePdf(200, 300, 1, 'first');
    const second = await makePdf(300, 400, 1, 'second');

    const result = await mergeDocuments(
      [
        { bytes: first, pages: [0] },
        { bytes: second, pages: [0] },
      ],
      { blankPageBetween: true, title: 'Combined document' }
    );

    expect(result.pageCount).toBe(3);
    const merged = await PDFDocument.load(result.bytes);
    expect(merged.getPage(1).getWidth()).toBe(200);
    expect(merged.getPage(1).getHeight()).toBe(300);
    expect(merged.getTitle()).toBe('Combined document');
  });

  it('supports selecting and reordering pages from one document', async () => {
    const source = await makePdf(200, 300, 4, 'source');
    const result = await mergeDocuments([{ bytes: source, pages: [3, 1, 1] }]);

    expect(result.pageCount).toBe(3);
  });

  it('rejects empty documents and out-of-range pages', async () => {
    const source = await makePdf(200, 300, 2, 'source');

    await expect(mergeDocuments([{ bytes: source, pages: [] }])).rejects.toThrow(
      'at least one page'
    );
    await expect(mergeDocuments([{ bytes: source, pages: [0, 5] }])).rejects.toThrow(
      'does not exist'
    );
    await expect(mergeDocuments([])).rejects.toThrow('at least one');
  });
});

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PDFDocument } from 'pdf-lib';

const temporaryRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-merger-api-'));
process.env.PDF_MERGER_DATA_DIR = temporaryRoot;

const { default: app, ensureDirectories } = await import('../server/app.js');
const { removeAll } = await import('../server/lib/store.js');

async function makePdf(width, height, pageCount) {
  const document = await PDFDocument.create();
  for (let index = 0; index < pageCount; index += 1) {
    const page = document.addPage([width, height]);
    page.drawText(`Page ${index + 1}`, { x: 20, y: height - 30, size: 12 });
  }
  return Buffer.from(await document.save());
}

async function uploadPdf(buffer, filename) {
  const response = await request(app).post('/api/files').attach('file', buffer, filename);
  expect(response.status).toBe(201);
  return response.body.file;
}

function binaryParser(response, callback) {
  const chunks = [];
  response.on('data', (chunk) => chunks.push(chunk));
  response.on('end', () => callback(null, Buffer.concat(chunks)));
}

beforeAll(async () => {
  await ensureDirectories();
});

afterAll(async () => {
  await removeAll();
  await fs.rm(temporaryRoot, { recursive: true, force: true });
});

describe('API', () => {
  it('reports health and the available Word engine', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.limits.maxFiles).toBeGreaterThan(0);
    expect(['libreoffice', 'chromium', 'none']).toContain(
      response.body.wordConversion.engine
    );
  });

  it('uploads a PDF and returns its page count', async () => {
    const file = await uploadPdf(await makePdf(200, 300, 3), 'three-pages.pdf');
    expect(file.name).toBe('three-pages.pdf');
    expect(file.kind).toBe('pdf');
    expect(file.pages).toBe(3);
    expect(file.converted).toBe(false);
    expect(file.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rejects files with the wrong magic bytes', async () => {
    const response = await request(app)
      .post('/api/files')
      .attach('file', Buffer.from('definitely not a pdf'), 'fake.pdf');
    expect(response.status).toBe(415);
    expect(response.body.error).toMatch(/valid PDF/);
  });

  it('rejects unsupported extensions', async () => {
    const response = await request(app)
      .post('/api/files')
      .attach('file', Buffer.from('hello'), 'notes.txt');
    expect(response.status).toBe(415);
    expect(response.body.error).toMatch(/not supported/);
  });

  it('merges selected pages and returns a PDF with the expected order', async () => {
    const first = await uploadPdf(await makePdf(200, 300, 3), 'first.pdf');
    const second = await uploadPdf(await makePdf(300, 400, 2), 'second.pdf');

    const response = await request(app)
      .post('/api/merge')
      .send({
        files: [
          { id: first.id, pages: '1-2' },
          { id: second.id, pages: '2' },
        ],
        outputName: 'combined-report',
      })
      .buffer(true)
      .parse(binaryParser);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/pdf/);
    expect(response.headers['content-disposition']).toContain('combined-report.pdf');
    expect(response.headers['x-merged-files']).toBe('2');
    expect(response.headers['x-merged-pages']).toBe('3');

    const merged = await PDFDocument.load(response.body);
    expect(merged.getPageCount()).toBe(3);
    expect(merged.getPage(0).getWidth()).toBe(200);
    expect(merged.getPage(1).getWidth()).toBe(200);
    expect(merged.getPage(2).getWidth()).toBe(300);
    expect(merged.getTitle()).toBe('combined-report');
  });

  it('adds blank pages between documents when requested', async () => {
    const first = await uploadPdf(await makePdf(200, 300, 1), 'blank-first.pdf');
    const second = await uploadPdf(await makePdf(300, 400, 1), 'blank-second.pdf');

    const response = await request(app)
      .post('/api/merge')
      .send({
        files: [
          { id: first.id, pages: '' },
          { id: second.id, pages: '' },
        ],
        blankPageBetween: true,
      })
      .buffer(true)
      .parse(binaryParser);

    expect(response.status).toBe(200);
    expect(response.headers['x-merged-pages']).toBe('3');

    const merged = await PDFDocument.load(response.body);
    expect(merged.getPageCount()).toBe(3);
    expect(merged.getPage(1).getWidth()).toBe(200);
    expect(merged.getPage(2).getWidth()).toBe(300);
  });

  it('returns helpful errors for bad ranges and expired documents', async () => {
    const file = await uploadPdf(await makePdf(200, 300, 2), 'range.pdf');

    const badRange = await request(app)
      .post('/api/merge')
      .send({ files: [{ id: file.id, pages: '5-9' }] });
    expect(badRange.status).toBe(400);
    expect(badRange.body.error).toContain('range.pdf');
    expect(badRange.body.error).toContain('between 1 and 2');

    const missing = await request(app)
      .post('/api/merge')
      .send({ files: [{ id: 'missing-id', pages: '' }] });
    expect(missing.status).toBe(404);
    expect(missing.body.error).toMatch(/expired/);

    const empty = await request(app).post('/api/merge').send({ files: [] });
    expect(empty.status).toBe(400);
  });

  it('deletes an uploaded document', async () => {
    const file = await uploadPdf(await makePdf(200, 300, 1), 'delete-me.pdf');
    const response = await request(app).delete(`/api/files/${file.id}`);
    expect(response.status).toBe(204);

    const secondDelete = await request(app).delete(`/api/files/${file.id}`);
    expect(secondDelete.status).toBe(404);
  });
});

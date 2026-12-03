import { describe, expect, it } from 'vitest';
import { buildWordHtml, sanitizeWordHtml } from '../server/lib/wordConverter.js';

describe('Word HTML conversion helpers', () => {
  it('keeps safe document markup', () => {
    const safe = sanitizeWordHtml(
      '<h1>Title</h1><p style="text-align:center">Hello <strong>world</strong></p>' +
        '<table><tr><th>Name</th><td>Value</td></tr></table>' +
        '<img src="data:image/png;base64,AAAA" alt="chart">'
    );

    expect(safe).toContain('<h1>Title</h1>');
    expect(safe).toContain('text-align:center');
    expect(safe).toContain('<strong>world</strong>');
    expect(safe).toContain('<table>');
    expect(safe).toContain('data:image/png;base64,AAAA');
  });

  it('removes scripts, event handlers and unsafe links', () => {
    const safe = sanitizeWordHtml(
      '<p onclick="alert(1)">Click</p>' +
        '<script>alert(1)</script>' +
        '<a href="javascript:alert(1)">bad</a>' +
        '<a href="https://example.com">good</a>' +
        '<img src="https://tracker.example/pixel.png">'
    );

    expect(safe).not.toContain('<script');
    expect(safe).not.toContain('onclick');
    expect(safe).not.toContain('javascript:');
    expect(safe).not.toContain('tracker.example');
    expect(safe).toContain('href="https://example.com"');
    expect(safe).toContain('good');
  });

  it('wraps the fragment in print-ready HTML with a CSP', () => {
    const html = buildWordHtml('<p>Hello</p>');
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('@page { size: A4;');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain('<p>Hello</p>');
  });
});

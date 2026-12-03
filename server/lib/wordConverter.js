import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import mammoth from 'mammoth';
import sanitizeHtml from 'sanitize-html';
import { findBrowser, findLibreOffice } from './browser.js';
import { HttpError } from './errors.js';

const PROCESS_TIMEOUT_MS = 120_000;
const FILE_WAIT_MS = 10_000;

export class WordConversionError extends HttpError {
  constructor(message, options) {
    super(422, message, options);
    this.name = 'WordConversionError';
  }
}

/** What is available for turning .docx/.doc files into PDFs right now. */
export function getWordConversionInfo() {
  if (findLibreOffice()) {
    return {
      available: true,
      engine: 'libreoffice',
      label: 'LibreOffice',
    };
  }

  if (findBrowser()) {
    return {
      available: true,
      engine: 'chromium',
      label: 'Headless Chromium',
    };
  }

  return {
    available: false,
    engine: 'none',
    label: 'Unavailable',
  };
}

export async function convertWordToPdf(sourcePath, destinationPath, extension) {
  const libreOffice = findLibreOffice();
  if (libreOffice) {
    const warnings = await convertWithLibreOffice(libreOffice, sourcePath, destinationPath);
    return { engine: 'libreoffice', warnings };
  }

  const browser = findBrowser();
  if (!browser) {
    throw new WordConversionError(
      'Word conversion is unavailable. Install LibreOffice or Chrome/Edge, then try again.'
    );
  }

  if (extension === '.doc') {
    throw new WordConversionError(
      'Legacy .doc files need LibreOffice. Save the file as .docx, or install LibreOffice and retry.'
    );
  }

  if (extension !== '.docx') {
    throw new WordConversionError('Only .docx and .doc files can be converted.');
  }

  const warnings = await convertDocxWithBrowser(browser, sourcePath, destinationPath);
  return { engine: 'chromium', warnings };
}

async function convertWithLibreOffice(binary, sourcePath, destinationPath) {
  const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-merger-lo-'));
  const profileUrl = pathToFileURL(path.join(temporaryDirectory, 'profile')).href;

  try {
    await runProcess(
      binary,
      [
        '--headless',
        '--nologo',
        '--nofirststartwizard',
        '--nodefault',
        `-env:UserInstallation=${profileUrl}`,
        '--convert-to',
        'pdf',
        '--outdir',
        temporaryDirectory,
        sourcePath,
      ],
      PROCESS_TIMEOUT_MS
    );

    const expected = path.join(
      temporaryDirectory,
      `${path.basename(sourcePath, path.extname(sourcePath))}.pdf`
    );
    await waitForFile(expected, FILE_WAIT_MS);
    await fs.copyFile(expected, destinationPath);
    return [];
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    throw new WordConversionError(
      `LibreOffice could not convert this document. ${firstLine(error.message)}`
    );
  } finally {
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
}

async function convertDocxWithBrowser(browser, sourcePath, destinationPath) {
  const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-merger-chrome-'));
  const htmlPath = path.join(temporaryDirectory, 'document.html');
  const profilePath = path.join(temporaryDirectory, 'profile');
  const temporaryPdf = path.join(temporaryDirectory, 'document.pdf');

  try {
    const result = await mammoth.convertToHtml({ path: sourcePath });
    const safeHtml = sanitizeWordHtml(result.value);
    await fs.writeFile(htmlPath, buildWordHtml(safeHtml), 'utf8');

    await runProcess(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--disable-sync',
        '--metrics-recording-only',
        '--mute-audio',
        '--hide-scrollbars',
        '--run-all-compositor-stages-before-draw',
        '--virtual-time-budget=1500',
        `--user-data-dir=${profilePath}`,
        `--print-to-pdf=${temporaryPdf}`,
        '--no-pdf-header-footer',
        pathToFileURL(htmlPath).href,
      ],
      PROCESS_TIMEOUT_MS
    );

    await waitForFile(temporaryPdf, FILE_WAIT_MS);
    await fs.copyFile(temporaryPdf, destinationPath);
    return result.messages.map((message) => message.message).filter(Boolean);
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    throw new WordConversionError(
      `Could not convert this Word document. ${firstLine(error.message)}`
    );
  } finally {
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
}

const ALLOWED_STYLES = {
  '*': {
    'text-align': [/^left$/, /^right$/, /^center$/, /^justify$/],
    'vertical-align': [/^top$/, /^middle$/, /^bottom$/],
    width: [/^\d+(?:\.\d+)?(?:px|pt|cm|mm|in|%)$/],
    height: [/^\d+(?:\.\d+)?(?:px|pt|cm|mm|in|%)$/],
    'padding-left': [/^\d+(?:\.\d+)?(?:px|pt|cm|mm|in)$/],
    'margin-left': [/^\d+(?:\.\d+)?(?:px|pt|cm|mm|in)$/],
  },
};

const SANITIZE_OPTIONS = {
  allowedTags: [
    'a',
    'b',
    'blockquote',
    'br',
    'caption',
    'code',
    'dd',
    'del',
    'div',
    'dl',
    'dt',
    'em',
    'figcaption',
    'figure',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'hr',
    'i',
    'img',
    'ins',
    'li',
    'mark',
    'ol',
    'p',
    'pre',
    's',
    'span',
    'strong',
    'sub',
    'sup',
    'table',
    'tbody',
    'td',
    'tfoot',
    'th',
    'thead',
    'tr',
    'u',
    'ul',
  ],
  allowedAttributes: {
    a: ['href', 'name', 'title'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan'],
    '*': ['style', 'class'],
  },
  allowedStyles: ALLOWED_STYLES,
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['data'],
  },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
};

/** Sanitize the HTML fragment produced by Mammoth before it reaches a browser. */
export function sanitizeWordHtml(html) {
  return sanitizeHtml(html, SANITIZE_OPTIONS);
}

/** Wrap a Word document's HTML in clean, print-ready styling. */
export function buildWordHtml(bodyHtml) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline';">
  <title>Converted document</title>
  <style>
    @page { size: A4; margin: 18mm 16mm 20mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #171717; }
    body {
      font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.45;
      overflow-wrap: break-word;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    h1, h2, h3, h4, h5, h6 { color: #111; line-height: 1.2; margin: 0 0 8pt; }
    h1 { font-size: 22pt; }
    h2 { font-size: 17pt; }
    h3 { font-size: 14pt; }
    h4 { font-size: 12pt; }
    h5, h6 { font-size: 11pt; }
    p { margin: 0 0 8pt; }
    ul, ol { margin: 0 0 8pt; padding-left: 22pt; }
    li { margin-bottom: 3pt; }
    table { width: 100%; border-collapse: collapse; margin: 10pt 0; }
    th, td {
      border: 1px solid #b9b9b9;
      padding: 4pt 6pt;
      text-align: left;
      vertical-align: top;
    }
    th { background: #f3f3f3; font-weight: 600; }
    img { max-width: 100%; height: auto; }
    a { color: #0b57d0; text-decoration: underline; }
    blockquote { margin: 8pt 0 8pt 12pt; padding-left: 10pt; border-left: 3px solid #d4d4d4; color: #444; }
    pre, code { font-family: Consolas, "Courier New", monospace; font-size: 9.5pt; }
    pre { white-space: pre-wrap; }
    hr { border: 0; border-top: 1px solid #ccc; margin: 12pt 0; }
    figure { margin: 10pt 0; }
    figcaption { font-size: 9pt; color: #666; }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

function runProcess(command, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (callback, value) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      callback(value);
    };

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish(reject, new Error(`The converter timed out after ${Math.round(timeoutMs / 1000)} seconds.`));
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      finish(reject, error);
    });

    child.on('close', (code) => {
      if (code === 0) {
        finish(resolve, { stdout, stderr });
      } else {
        const details = (stderr || stdout).trim().split('\n').slice(-3).join(' ');
        finish(
          reject,
          new Error(`The converter exited with code ${code}${details ? `: ${details}` : '.'}`)
        );
      }
    });
  });
}

async function waitForFile(filePath, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const stats = await fs.stat(filePath);
      if (stats.size > 100) {
        return;
      }
    } catch {
      // Keep waiting.
    }
    await delay(100);
  }
  throw new Error('The converter finished without producing a PDF.');
}

function firstLine(message) {
  return String(message ?? '')
    .split('\n')[0]
    .trim()
    .slice(0, 240);
}

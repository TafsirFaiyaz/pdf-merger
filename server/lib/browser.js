import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';

function exists(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function findOnPath(names) {
  const directories = (process.env.PATH ?? '')
    .split(path.delimiter)
    .filter(Boolean);
  const extensions = isWindows
    ? (process.env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';').filter(Boolean)
    : [''];

  for (const name of names) {
    for (const directory of directories) {
      for (const extension of extensions) {
        const candidate = path.join(directory, `${name}${extension}`);
        if (exists(candidate)) {
          return candidate;
        }
      }
    }
  }

  return null;
}

function playwrightRoots() {
  if (isWindows) {
    return [path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')];
  }
  if (isMac) {
    return [path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')];
  }
  return [path.join(os.homedir(), '.cache', 'ms-playwright')];
}

function findPlaywrightChromium() {
  for (const root of playwrightRoots()) {
    if (!exists(root) && !fs.existsSync(root)) {
      continue;
    }

    let entries = [];
    try {
      entries = fs
        .readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name.startsWith('chromium-'))
        .map((entry) => entry.name)
        .sort()
        .reverse();
    } catch {
      continue;
    }

    for (const entry of entries) {
      const base = path.join(root, entry);
      const candidates = isWindows
        ? [
            path.join(base, 'chrome-win64', 'chrome.exe'),
            path.join(base, 'chrome-win', 'chrome.exe'),
            path.join(base, 'chrome-win32', 'chrome.exe'),
          ]
        : isMac
          ? [
              path.join(base, 'chrome-mac-arm64', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
              path.join(base, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
            ]
          : [
              path.join(base, 'chrome-linux64', 'chrome'),
              path.join(base, 'chrome-linux', 'chrome'),
            ];

      for (const candidate of candidates) {
        if (exists(candidate)) {
          return candidate;
        }
      }
    }
  }

  return null;
}

/**
 * Locate a Chromium-family browser for headless Word -> PDF rendering.
 * Set CHROME_PATH to point at a specific binary.
 */
export function findBrowser() {
  const override = process.env.CHROME_PATH;
  if (override && exists(override)) {
    return override;
  }

  const programFiles = process.env.PROGRAMFILES ?? 'C:\\Program Files';
  const programFilesX86 = process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)';
  const localAppData = process.env.LOCALAPPDATA ?? '';

  const absoluteCandidates = isWindows
    ? [
        path.join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(programFiles, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
      ]
    : isMac
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
          '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/snap/bin/chromium',
          '/usr/bin/microsoft-edge',
        ];

  for (const candidate of absoluteCandidates) {
    if (exists(candidate)) {
      return candidate;
    }
  }

  const fromPath = findOnPath([
    'msedge',
    'chrome',
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    'microsoft-edge',
    'brave',
  ]);
  if (fromPath) {
    return fromPath;
  }

  return findPlaywrightChromium();
}

/** Locate LibreOffice. When present it gives the highest-fidelity conversion. */
export function findLibreOffice() {
  const override = process.env.SOFFICE_PATH;
  if (override && exists(override)) {
    return override;
  }

  const programFiles = process.env.PROGRAMFILES ?? 'C:\\Program Files';
  const programFilesX86 = process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)';

  const candidates = isWindows
    ? [
        path.join(programFiles, 'LibreOffice', 'program', 'soffice.exe'),
        path.join(programFilesX86, 'LibreOffice', 'program', 'soffice.exe'),
      ]
    : isMac
      ? ['/Applications/LibreOffice.app/Contents/MacOS/soffice']
      : ['/usr/bin/soffice', '/usr/local/bin/soffice', '/snap/bin/libreoffice'];

  for (const candidate of candidates) {
    if (exists(candidate)) {
      return candidate;
    }
  }

  return findOnPath(['soffice', 'libreoffice']);
}

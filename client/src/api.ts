import type { Health, MergeResult, ServerFile } from './types';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function getHealth(): Promise<Health> {
  const response = await fetch('/api/health', { cache: 'no-store' });
  if (!response.ok) {
    throw new ApiError('Could not reach the PDF Merger server.', response.status);
  }
  return (await response.json()) as Health;
}

export function uploadFile(
  file: File,
  onProgress: (percent: number) => void
): Promise<ServerFile> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', '/api/files');
    request.responseType = 'json';
    request.timeout = 180_000;

    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    });

    request.addEventListener('load', () => {
      const payload = request.response as { file?: ServerFile; error?: string } | null;
      if (request.status >= 200 && request.status < 300 && payload?.file) {
        onProgress(100);
        resolve(payload.file);
        return;
      }

      reject(
        new ApiError(
          payload?.error ?? `Upload failed with status ${request.status}.`,
          request.status
        )
      );
    });

    request.addEventListener('error', () => {
      reject(new ApiError('Could not reach the server. Is it running?'));
    });

    request.addEventListener('timeout', () => {
      reject(new ApiError('The upload took too long. Try a smaller document.'));
    });

    const formData = new FormData();
    formData.append('file', file);
    request.send(formData);
  });
}

export async function deleteFile(id: string): Promise<void> {
  const response = await fetch(`/api/files/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok && response.status !== 404) {
    throw new ApiError('Could not remove the document from the server.', response.status);
  }
}

export interface MergeRequestItem {
  id: string;
  pages: string;
}

export async function mergeFiles(
  files: MergeRequestItem[],
  options: { outputName: string; blankPageBetween: boolean }
): Promise<MergeResult> {
  const startedAt = performance.now();
  const response = await fetch('/api/merge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      files,
      outputName: options.outputName,
      blankPageBetween: options.blankPageBetween,
    }),
  });

  if (!response.ok) {
    throw new ApiError(await readError(response), response.status);
  }

  const blob = await response.blob();
  const headerName = parseContentDisposition(response.headers.get('Content-Disposition'));
  const filename = headerName || ensurePdfName(options.outputName);

  return {
    blob,
    url: URL.createObjectURL(blob),
    filename,
    size: blob.size,
    pages: Number(response.headers.get('X-Merged-Pages')) || 0,
    files: Number(response.headers.get('X-Merged-Files')) || files.length,
    elapsedMs:
      Number(response.headers.get('X-Merge-Time')) || Math.round(performance.now() - startedAt),
  };
}

async function readError(response: Response): Promise<string> {
  try {
    const contentType = response.headers.get('Content-Type') ?? '';
    if (contentType.includes('application/json')) {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) {
        return payload.error;
      }
    }
  } catch {
    // Fall through to the generic message.
  }
  return `The merge failed with status ${response.status}. Please try again.`;
}

function parseContentDisposition(header: string | null): string | null {
  if (!header) {
    return null;
  }

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1].trim());
    } catch {
      return encoded[1].trim();
    }
  }

  const plain = /filename="([^"]+)"/i.exec(header);
  return plain?.[1] ?? null;
}

function ensurePdfName(name: string): string {
  return /\.pdf$/i.test(name) ? name : `${name || 'merged'}.pdf`;
}

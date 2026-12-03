export type FileKind = 'pdf' | 'docx' | 'doc';
export type UploadStatus = 'uploading' | 'ready' | 'error';

export interface ServerFile {
  id: string;
  name: string;
  kind: FileKind;
  size: number;
  pages: number;
  converted: boolean;
  engine: string | null;
}

export interface QueueItem {
  key: string;
  file?: File;
  id?: string;
  name: string;
  size: number;
  kind: FileKind;
  pages: number;
  range: string;
  status: UploadStatus;
  progress: number;
  converted?: boolean;
  engine?: string | null;
  error?: string;
}

export interface WordConversionInfo {
  available: boolean;
  engine: string;
  label: string;
}

export interface Health {
  ok: boolean;
  wordConversion: WordConversionInfo;
  limits: {
    maxFiles: number;
    maxFileSize: number;
    uploadTtlMs: number;
  };
}

export interface MergeResult {
  blob: Blob;
  url: string;
  filename: string;
  size: number;
  pages: number;
  files: number;
  elapsedMs: number;
}

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  message: string;
}

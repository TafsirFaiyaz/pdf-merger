import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  FileText,
  Files,
  Plus,
  Scissors,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { deleteFile, getHealth, mergeFiles, uploadFile } from './api';
import { Dropzone } from './components/Dropzone';
import { FileRow } from './components/FileRow';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { MergePanel } from './components/MergePanel';
import { SuccessDialog } from './components/SuccessDialog';
import { Toasts } from './components/Toasts';
import { useTheme } from './hooks/useTheme';
import {
  createKey,
  defaultOutputName,
  downloadBlob,
  formatDurationWords,
  kindFromName,
  stripPdfExtension,
} from './lib/files';
import type {
  Health,
  MergeResult,
  QueueItem,
  ToastKind,
  ToastMessage,
} from './types';

const FALLBACK_MAX_FILES = 20;
const FALLBACK_MAX_FILE_SIZE = 60 * 1024 * 1024;
const FALLBACK_TTL_MS = 2 * 60 * 60 * 1000;

const FEATURES = [
  { icon: FileText, label: 'PDF + Word' },
  { icon: ArrowUpDown, label: 'Drag to reorder' },
  { icon: Scissors, label: 'Page ranges' },
  { icon: ShieldCheck, label: 'Auto-delete' },
] as const;

export function App() {
  const { theme, toggleTheme } = useTheme();

  const [items, setItems] = useState<QueueItem[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [outputName, setOutputName] = useState(defaultOutputName);
  const [blankPageBetween, setBlankPageBetween] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [result, setResult] = useState<MergeResult | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  const itemsRef = useRef<QueueItem[]>([]);
  const removedKeys = useRef(new Set<string>());
  const uploadChain = useRef<Promise<void>>(Promise.resolve());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<MergeResult | null>(null);
  const toastCounter = useRef(0);

  const applyItems = useCallback((updater: (current: QueueItem[]) => QueueItem[]) => {
    const next = updater(itemsRef.current);
    itemsRef.current = next;
    setItems(next);
  }, []);

  const showToast = useCallback((kind: ToastKind, message: string) => {
    const id = toastCounter.current + 1;
    toastCounter.current = id;
    setToasts((current) => [...current.slice(-2), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    let active = true;
    getHealth()
      .then((value) => {
        if (active) {
          setHealth(value);
        }
      })
      .catch(() => {
        if (active) {
          showToast(
            'error',
            'Cannot reach the PDF Merger server. Start it with "npm run dev" and refresh.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (resultRef.current) {
        URL.revokeObjectURL(resultRef.current.url);
      }
    };
  }, []);

  const runUpload = useCallback(
    async (item: QueueItem) => {
      if (!item.file) {
        return;
      }

      try {
        const serverFile = await uploadFile(item.file, (progress) => {
          applyItems((current) =>
            current.map((existing) =>
              existing.key === item.key && existing.status === 'uploading'
                ? { ...existing, progress }
                : existing
            )
          );
        });

        const wasRemoved =
          removedKeys.current.has(item.key) ||
          !itemsRef.current.some((existing) => existing.key === item.key);

        if (wasRemoved) {
          removedKeys.current.delete(item.key);
          await deleteFile(serverFile.id).catch(() => undefined);
          return;
        }

        applyItems((current) =>
          current.map((existing) =>
            existing.key === item.key
              ? {
                  ...existing,
                  id: serverFile.id,
                  name: serverFile.name,
                  kind: serverFile.kind,
                  size: serverFile.size,
                  pages: serverFile.pages,
                  converted: serverFile.converted,
                  engine: serverFile.engine,
                  status: 'ready',
                  progress: 100,
                  error: undefined,
                }
              : existing
          )
        );

        showToast(
          'success',
          serverFile.converted
            ? `${serverFile.name} converted to PDF.`
            : `${serverFile.name} added.`
        );
      } catch (error) {
        if (removedKeys.current.has(item.key)) {
          removedKeys.current.delete(item.key);
          return;
        }

        const message =
          error instanceof Error ? error.message : 'The upload failed. Please try again.';
        applyItems((current) =>
          current.map((existing) =>
            existing.key === item.key
              ? { ...existing, status: 'error', progress: 0, error: message }
              : existing
          )
        );
        showToast('error', message);
      }
    },
    [applyItems, showToast]
  );

  const enqueueUpload = useCallback(
    (item: QueueItem) => {
      uploadChain.current = uploadChain.current
        .then(() => runUpload(item))
        .catch(() => undefined);
    },
    [runUpload]
  );

  const addFiles = useCallback(
    (fileList: FileList) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) {
        return;
      }

      const maxFiles = health?.limits.maxFiles ?? FALLBACK_MAX_FILES;
      const maxFileSize = health?.limits.maxFileSize ?? FALLBACK_MAX_FILE_SIZE;

      const unsupported = incoming.filter((file) => !kindFromName(file.name));
      const oversized = incoming.filter(
        (file) => kindFromName(file.name) && file.size > maxFileSize
      );
      const valid = incoming.filter(
        (file) => kindFromName(file.name) && file.size <= maxFileSize
      );

      const problems: string[] = [];
      if (unsupported.length > 0) {
        problems.push(
          unsupported.length === 1
            ? `"${unsupported[0].name}" is not a PDF or Word document.`
            : `${unsupported.length} files were skipped because they are not PDFs or Word documents.`
        );
      }
      if (oversized.length > 0) {
        problems.push(
          oversized.length === 1
            ? `"${oversized[0].name}" is too large.`
            : `${oversized.length} files are too large.`
        );
      }
      if (problems.length > 0) {
        showToast('error', problems.join(' '));
      }

      const capacity = Math.max(0, maxFiles - itemsRef.current.length);
      if (capacity === 0) {
        showToast('info', `You can queue up to ${maxFiles} documents at a time.`);
        return;
      }

      const accepted = valid.slice(0, capacity);
      if (accepted.length < valid.length) {
        showToast('info', `Only ${maxFiles} documents can be queued at a time.`);
      }
      if (accepted.length === 0) {
        return;
      }

      const newItems: QueueItem[] = accepted.map((file) => ({
        key: createKey(),
        file,
        name: file.name,
        size: file.size,
        kind: kindFromName(file.name)!,
        pages: 0,
        range: '',
        status: 'uploading',
        progress: 0,
      }));

      applyItems((current) => [...current, ...newItems]);
      newItems.forEach(enqueueUpload);
    },
    [applyItems, enqueueUpload, health, showToast]
  );

  const retryItem = useCallback(
    (key: string) => {
      const item = itemsRef.current.find((existing) => existing.key === key);
      if (!item?.file) {
        return;
      }

      removedKeys.current.delete(key);
      const retry: QueueItem = {
        ...item,
        status: 'uploading',
        progress: 0,
        error: undefined,
      };
      applyItems((current) =>
        current.map((existing) => (existing.key === key ? retry : existing))
      );
      enqueueUpload(retry);
    },
    [applyItems, enqueueUpload]
  );

  const removeItem = useCallback(
    (key: string) => {
      const item = itemsRef.current.find((existing) => existing.key === key);
      if (!item) {
        return;
      }

      removedKeys.current.add(key);
      applyItems((current) => current.filter((existing) => existing.key !== key));

      if (item.status === 'ready' && item.id) {
        void deleteFile(item.id).catch(() => undefined);
      }
    },
    [applyItems]
  );

  const changeRange = useCallback(
    (key: string, range: string) => {
      const cleaned = range.replace(/[^\d,\-\s]/g, '');
      applyItems((current) =>
        current.map((item) => (item.key === key ? { ...item, range: cleaned } : item))
      );
    },
    [applyItems]
  );

  const moveItem = useCallback(
    (from: number, to: number) => {
      applyItems((current) => {
        if (
          from === to ||
          from < 0 ||
          to < 0 ||
          from >= current.length ||
          to >= current.length
        ) {
          return current;
        }
        const next = [...current];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      });
    },
    [applyItems]
  );

  const handleDragStart = useCallback(
    (event: DragEvent<HTMLDivElement>, index: number) => {
      setDraggingIndex(index);
      setDropTargetIndex(index);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(index));
    },
    []
  );

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>, index: number) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setDropTargetIndex(index);
    },
    []
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>, index: number) => {
      event.preventDefault();
      if (draggingIndex !== null && draggingIndex !== index) {
        moveItem(draggingIndex, index);
      }
      setDraggingIndex(null);
      setDropTargetIndex(null);
    },
    [draggingIndex, moveItem]
  );

  const handleDragEnd = useCallback(() => {
    setDraggingIndex(null);
    setDropTargetIndex(null);
  }, []);

  const openPicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      if (event.target.files?.length) {
        addFiles(event.target.files);
      }
      event.target.value = '';
    },
    [addFiles]
  );

  const closeDialog = useCallback(() => {
    if (resultRef.current) {
      URL.revokeObjectURL(resultRef.current.url);
    }
    resultRef.current = null;
    setResult(null);
  }, []);

  const startOver = useCallback(() => {
    for (const item of itemsRef.current) {
      if (item.status === 'ready' && item.id) {
        void deleteFile(item.id).catch(() => undefined);
      }
    }
    applyItems(() => []);
    setOutputName(defaultOutputName());
    setBlankPageBetween(false);
    closeDialog();
  }, [applyItems, closeDialog]);

  const handleMerge = useCallback(async () => {
    const ready = itemsRef.current.filter((item) => item.status === 'ready' && item.id);
    if (ready.length === 0 || isMerging) {
      return;
    }

    setIsMerging(true);
    try {
      if (resultRef.current) {
        URL.revokeObjectURL(resultRef.current.url);
        resultRef.current = null;
      }

      const merged = await mergeFiles(
        ready.map((item) => ({ id: item.id!, pages: item.range })),
        {
          outputName: `${outputName.trim() || 'merged'}.pdf`,
          blankPageBetween,
        }
      );

      resultRef.current = merged;
      setResult(merged);
      downloadBlob(merged.url, merged.filename);
      showToast(
        'success',
        `Merged ${merged.files} ${merged.files === 1 ? 'document' : 'documents'} into ${merged.pages} pages.`
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'The merge failed. Please try again.';
      showToast('error', message);
    } finally {
      setIsMerging(false);
    }
  }, [blankPageBetween, isMerging, outputName, showToast]);

  const readyCount = items.filter((item) => item.status === 'ready').length;
  const pendingCount = items.filter((item) => item.status === 'uploading').length;
  const totalPages = items
    .filter((item) => item.status === 'ready')
    .reduce((sum, item) => sum + item.pages, 0);
  const canMerge = readyCount > 0 && pendingCount === 0 && !isMerging;

  const maxFiles = health?.limits.maxFiles ?? FALLBACK_MAX_FILES;
  const maxFileSize = health?.limits.maxFileSize ?? FALLBACK_MAX_FILE_SIZE;
  const ttlMs = health?.limits.uploadTtlMs ?? FALLBACK_TTL_MS;
  const wordConversionMissing = health !== null && !health.wordConversion.available;

  return (
    <div className="app">
      <Header onToggleTheme={toggleTheme} theme={theme} />

      <main className="main">
        <div className="container">
          <section className="hero">
            <span className="eyebrow">
              <Sparkles size={13} />
              Local-first document merging
            </span>
            <h1>
              Merge PDFs &amp; Word docs,
              <br />
              <span className="gradient-text">exactly in order.</span>
            </h1>
            <p>
              Drop your documents, drag them into the sequence you want, and download one
              clean PDF. No accounts, no cloud, no fuss.
            </p>
            <div className="feature-pills">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <span className="feature-pill" key={feature.label}>
                    <Icon size={13} />
                    {feature.label}
                  </span>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="workspace-title" className="workspace">
            <div className="workspace-head">
              <div className="workspace-heading">
                <span className="section-icon">
                  <Files size={16} />
                </span>
                <h2 id="workspace-title">Your documents</h2>
                {items.length > 0 && <span className="count-chip">{items.length}</span>}
              </div>

              {items.length > 0 && (
                <button className="text-button" onClick={openPicker} type="button">
                  <Plus size={15} />
                  Add files
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <Dropzone
                maxFileSize={maxFileSize}
                maxFiles={maxFiles}
                onBrowse={openPicker}
                onFiles={addFiles}
              />
            ) : (
              <>
                <Dropzone
                  compact
                  maxFileSize={maxFileSize}
                  maxFiles={maxFiles}
                  onBrowse={openPicker}
                  onFiles={addFiles}
                />
                <div className="file-list">
                  {items.map((item, index) => (
                    <FileRow
                      index={index}
                      isDragging={draggingIndex === index}
                      isDropTarget={
                        draggingIndex !== null &&
                        dropTargetIndex === index &&
                        draggingIndex !== index
                      }
                      item={item}
                      key={item.key}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragStart={handleDragStart}
                      onDrop={handleDrop}
                      onMoveDown={(from) => moveItem(from, from + 1)}
                      onMoveUp={(from) => moveItem(from, from - 1)}
                      onRangeChange={changeRange}
                      onRemove={removeItem}
                      onRetry={retryItem}
                      total={items.length}
                    />
                  ))}
                </div>
                <MergePanel
                  blankPageBetween={blankPageBetween}
                  canMerge={canMerge}
                  isMerging={isMerging}
                  onMerge={handleMerge}
                  onOutputNameChange={(value) => setOutputName(stripPdfExtension(value))}
                  onToggleBlankPage={() => setBlankPageBetween((current) => !current)}
                  outputName={outputName}
                  pendingCount={pendingCount}
                  readyCount={readyCount}
                  totalPages={totalPages}
                />
              </>
            )}
          </section>

          {wordConversionMissing && (
            <div className="conversion-notice">
              <AlertCircle size={16} />
              <span>
                Word conversion is unavailable on this server. PDFs still merge normally. Install
                Chrome, Edge or LibreOffice to enable DOCX files.
              </span>
            </div>
          )}

          <div className="trust-row">
            <ShieldCheck size={15} />
            <span>
              Files are processed on this server and automatically deleted after{' '}
              {formatDurationWords(ttlMs)}.
            </span>
          </div>
        </div>
      </main>

      <Footer />

      <input
        accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
        aria-hidden="true"
        className="visually-hidden"
        multiple
        onChange={handleFileInput}
        ref={fileInputRef}
        tabIndex={-1}
        type="file"
      />

      <Toasts onDismiss={dismissToast} toasts={toasts} />

      {result && (
        <SuccessDialog onClose={closeDialog} onStartOver={startOver} result={result} />
      )}
    </div>
  );
}

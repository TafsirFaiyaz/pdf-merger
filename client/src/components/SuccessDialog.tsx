import { useEffect, useRef, type CSSProperties } from 'react';
import { Check, Download, X } from 'lucide-react';
import type { MergeResult } from '../types';
import { formatBytes, formatDuration } from '../lib/files';

interface SuccessDialogProps {
  result: MergeResult;
  onClose: () => void;
  onStartOver: () => void;
}

const CONFETTI_COLORS = [
  'var(--accent)',
  'var(--accent-2)',
  'var(--accent-3)',
  'var(--success)',
];

export function SuccessDialog({ result, onClose, onStartOver }: SuccessDialogProps) {
  const downloadRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    downloadRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        aria-labelledby="success-title"
        aria-modal="true"
        className="dialog"
        role="dialog"
      >
        <span className="dialog-glow" aria-hidden="true" />
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 14 }).map((_, index) => (
            <span
              key={index}
              style={
                {
                  left: `${14 + ((index * 5.3) % 72)}%`,
                  animationDelay: `${index * 26}ms`,
                  background: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
                  '--drift': `${((index % 7) - 3) * 14}px`,
                } as CSSProperties
              }
            />
          ))}
        </div>

        <button
          aria-label="Close dialog"
          className="icon-button dialog-close"
          onClick={onClose}
          type="button"
        >
          <X size={16} />
        </button>

        <div className="success-icon">
          <Check size={30} strokeWidth={3} />
        </div>

        <p className="dialog-eyebrow">Merge complete</p>
        <h2 id="success-title">Your PDF is ready.</h2>
        <p className="dialog-filename">{result.filename}</p>

        <div className="result-stats">
          <div className="result-stat">
            <strong>{result.files}</strong>
            <span>Documents</span>
          </div>
          <div className="result-stat">
            <strong>{result.pages}</strong>
            <span>Pages</span>
          </div>
          <div className="result-stat">
            <strong>{formatBytes(result.size)}</strong>
            <span>File size</span>
          </div>
          <div className="result-stat">
            <strong>{formatDuration(result.elapsedMs)}</strong>
            <span>Merge time</span>
          </div>
        </div>

        <div className="dialog-actions">
          <a
            className="button button-primary"
            download={result.filename}
            href={result.url}
            ref={downloadRef}
          >
            <Download size={18} />
            Download PDF
          </a>
          <button className="button button-ghost" onClick={onClose} type="button">
            Done
          </button>
        </div>

        <p className="dialog-hint">Your download should have started automatically.</p>
        <button className="link-button" onClick={onStartOver} type="button">
          Start a new merge
        </button>
      </div>
    </div>
  );
}

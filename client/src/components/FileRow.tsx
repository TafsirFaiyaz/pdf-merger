import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Loader2,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { DragEvent } from 'react';
import type { QueueItem } from '../types';
import { formatBytes, pluralize } from '../lib/files';

interface FileRowProps {
  item: QueueItem;
  index: number;
  total: number;
  isDragging: boolean;
  isDropTarget: boolean;
  onRemove: (key: string) => void;
  onRetry: (key: string) => void;
  onRangeChange: (key: string, range: string) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onDragStart: (event: DragEvent<HTMLDivElement>, index: number) => void;
  onDragOver: (event: DragEvent<HTMLDivElement>, index: number) => void;
  onDrop: (event: DragEvent<HTMLDivElement>, index: number) => void;
  onDragEnd: () => void;
}

const PAGE_RANGE_TITLE = 'Optional. Examples: 1-3, 5, 8- (leave blank for every page)';

export function FileRow({
  item,
  index,
  total,
  isDragging,
  isDropTarget,
  onRemove,
  onRetry,
  onRangeChange,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: FileRowProps) {
  const isReady = item.status === 'ready';
  const isUploading = item.status === 'uploading';
  const isError = item.status === 'error';

  return (
    <div
      className={[
        'file-row',
        isDragging ? 'is-dragging' : '',
        isDropTarget ? 'is-drop-target' : '',
        `file-row-${item.status}`,
      ]
        .filter(Boolean)
        .join(' ')}
      onDragOver={(event) => onDragOver(event, index)}
      onDrop={(event) => onDrop(event, index)}
    >
      <div
        aria-label={`Drag to reorder ${item.name}`}
        className={`file-order${isUploading ? ' is-disabled' : ''}`}
        draggable={!isUploading}
        onDragEnd={onDragEnd}
        onDragStart={(event) => onDragStart(event, index)}
        title="Drag to reorder"
      >
        <span className="order-number">{String(index + 1).padStart(2, '0')}</span>
        <GripVertical size={13} />
      </div>

      <div className={`file-badge file-badge-${item.kind === 'pdf' ? 'pdf' : 'word'}`}>
        <span className="file-badge-fold" aria-hidden="true" />
        <span className="file-badge-type">
          {item.kind === 'pdf' ? 'PDF' : item.kind === 'docx' ? 'DOCX' : 'DOC'}
        </span>
      </div>

      <div className="file-body">
        <div className="file-name-line">
          <span className="file-name" title={item.name}>
            {item.name}
          </span>
          {item.converted && <span className="tag tag-word">Word → PDF</span>}
        </div>

        {isReady && (
          <div className="file-meta">
            <span>
              {item.pages} {pluralize(item.pages, 'page')}
            </span>
            <span className="meta-dot" aria-hidden="true" />
            <span>{formatBytes(item.size)}</span>
            <span className="meta-dot" aria-hidden="true" />
            <span className="meta-success">Ready</span>
          </div>
        )}

        {isUploading && (
          <>
            <div className="file-meta">
              <span className="meta-converting">
                <Loader2 className="spin" size={12} />
                {item.progress > 0 && item.progress < 100
                  ? `Uploading… ${item.progress}%`
                  : 'Preparing document…'}
              </span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <span
                className="progress-fill"
                style={{ width: `${Math.max(6, item.progress)}%` }}
              />
            </div>
          </>
        )}

        {isError && (
          <div className="file-meta file-error">
            <AlertCircle size={13} />
            <span>{item.error ?? 'Upload failed.'}</span>
          </div>
        )}
      </div>

      <div className={`range-field${isReady ? '' : ' is-muted'}`}>
        <span className="range-label">Pages</span>
        <input
          aria-label={`Page range for ${item.name}`}
          disabled={!isReady}
          onChange={(event) => onRangeChange(item.key, event.target.value)}
          placeholder="All"
          spellCheck={false}
          title={PAGE_RANGE_TITLE}
          type="text"
          value={item.range}
        />
      </div>

      <div className="file-actions">
        {isReady && (
          <>
            <button
              aria-label={`Move ${item.name} up`}
              className="icon-button action-button"
              disabled={index === 0}
              onClick={() => onMoveUp(index)}
              title="Move up"
              type="button"
            >
              <ChevronUp size={16} />
            </button>
            <button
              aria-label={`Move ${item.name} down`}
              className="icon-button action-button"
              disabled={index === total - 1}
              onClick={() => onMoveDown(index)}
              title="Move down"
              type="button"
            >
              <ChevronDown size={16} />
            </button>
          </>
        )}

        {isError && (
          <button
            aria-label={`Retry ${item.name}`}
            className="icon-button action-button"
            onClick={() => onRetry(item.key)}
            title="Retry upload"
            type="button"
          >
            <RotateCw size={16} />
          </button>
        )}

        <button
          aria-label={`Remove ${item.name}`}
          className="icon-button action-button action-danger"
          onClick={() => onRemove(item.key)}
          title="Remove"
          type="button"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

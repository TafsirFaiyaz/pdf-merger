import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { FileUp, Plus } from 'lucide-react';
import { formatBytes } from '../lib/files';

interface DropzoneProps {
  compact?: boolean;
  maxFiles: number;
  maxFileSize: number;
  onBrowse: () => void;
  onFiles: (files: FileList) => void;
}

export function Dropzone({
  compact = false,
  maxFiles,
  maxFileSize,
  onBrowse,
  onFiles,
}: DropzoneProps) {
  const [isOver, setIsOver] = useState(false);
  const dragDepth = useRef(0);

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current += 1;
    setIsOver(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) {
      setIsOver(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setIsOver(false);
    if (event.dataTransfer.files.length > 0) {
      onFiles(event.dataTransfer.files);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onBrowse();
    }
  }

  return (
    <div
      aria-label="Add PDF or Word documents"
      className={`dropzone${compact ? ' dropzone-compact' : ''}${isOver ? ' is-over' : ''}`}
      onClick={onBrowse}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
    >
      <span className="dropzone-icon">
        {compact ? <Plus size={20} /> : <FileUp size={28} />}
      </span>

      <div className="dropzone-copy">
        <h2>{compact ? 'Add more documents' : 'Drop your documents here'}</h2>
        <p>
          {compact ? (
            <>
              Drag files in, or <span className="inline-action">browse</span>
            </>
          ) : (
            <>
              PDF, DOCX or DOC <span className="middot">·</span> up to {maxFiles} files{' '}
              <span className="middot">·</span> {formatBytes(maxFileSize)} each
            </>
          )}
        </p>
      </div>

      {!compact && (
        <span className="button button-soft dropzone-button">
          <Plus size={16} />
          Choose files
        </span>
      )}
    </div>
  );
}

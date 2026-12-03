import { ArrowRight, Files, Layers, Loader2, Sparkles } from 'lucide-react';
import { pluralize } from '../lib/files';

interface MergePanelProps {
  readyCount: number;
  totalPages: number;
  pendingCount: number;
  outputName: string;
  blankPageBetween: boolean;
  isMerging: boolean;
  canMerge: boolean;
  onOutputNameChange: (value: string) => void;
  onToggleBlankPage: () => void;
  onMerge: () => void;
}

export function MergePanel({
  readyCount,
  totalPages,
  pendingCount,
  outputName,
  blankPageBetween,
  isMerging,
  canMerge,
  onOutputNameChange,
  onToggleBlankPage,
  onMerge,
}: MergePanelProps) {
  return (
    <div className="merge-panel">
      <div className="merge-summary">
        <div className="summary-stats">
          <span className="summary-stat">
            <Files size={15} />
            {readyCount} {pluralize(readyCount, 'document')}
          </span>
          <span className="summary-stat">
            <Layers size={15} />
            {totalPages} {pluralize(totalPages, 'page')}
          </span>
        </div>
        <span className="summary-note">
          {pendingCount > 0 ? (
            <>
              <Loader2 className="spin" size={13} />
              Finishing {pendingCount} {pluralize(pendingCount, 'upload')}…
            </>
          ) : (
            <>
              <Sparkles size={13} />
              Ready when you are
            </>
          )}
        </span>
      </div>

      <div className="merge-options">
        <label className="output-field">
          <span className="output-label">Save as</span>
          <span className="output-control">
            <input
              aria-label="Output file name"
              maxLength={80}
              onChange={(event) => onOutputNameChange(event.target.value)}
              placeholder="merged-document"
              spellCheck={false}
              type="text"
              value={outputName}
            />
            <span className="output-suffix">.pdf</span>
          </span>
        </label>

        <button
          aria-checked={blankPageBetween}
          className={`toggle${blankPageBetween ? ' is-on' : ''}`}
          onClick={onToggleBlankPage}
          role="switch"
          type="button"
        >
          <span className="toggle-track" aria-hidden="true">
            <span className="toggle-thumb" />
          </span>
          Blank page between files
        </button>
      </div>

      <button
        className="button button-primary merge-button"
        disabled={!canMerge}
        onClick={onMerge}
        type="button"
      >
        {isMerging ? (
          <>
            <Loader2 className="spin" size={19} />
            Merging documents…
          </>
        ) : (
          <>
            Merge {readyCount > 0 ? `${readyCount} ${pluralize(readyCount, 'document')}` : 'documents'}
            <ArrowRight size={19} />
          </>
        )}
      </button>
    </div>
  );
}

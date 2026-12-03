import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastKind, ToastMessage } from '../types';

interface ToastsProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

const ICONS: Record<ToastKind, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div aria-atomic="false" aria-live="polite" className="toast-stack">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.kind];
        return (
          <div
            className={`toast toast-${toast.kind}`}
            key={toast.id}
            role={toast.kind === 'error' ? 'alert' : 'status'}
          >
            <span className="toast-icon">
              <Icon size={17} />
            </span>
            <span className="toast-message">{toast.message}</span>
            <button
              aria-label="Dismiss notification"
              className="toast-close"
              onClick={() => onDismiss(toast.id)}
              type="button"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

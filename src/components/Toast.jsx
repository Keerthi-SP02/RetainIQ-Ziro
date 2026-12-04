import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function Toast({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="riq-toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="riq-toast">
          <div className="d-flex align-items-start gap-2">
            {t.type === 'error' ? (
              <AlertCircle size={16} className="mt-1 flex-shrink-0" style={{ color: '#F87171' }} />
            ) : (
              <CheckCircle2 size={16} className="mt-1 flex-shrink-0" style={{ color: '#34D399' }} />
            )}
            <div>
              {t.title && <div className="fw-semibold" style={{ fontSize: '13px' }}>{t.title}</div>}
              <div style={{ fontSize: '12.5px', color: '#E2E8F0' }}>{t.message}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm p-0 border-0 text-light"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

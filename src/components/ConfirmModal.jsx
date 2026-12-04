import React from 'react';

export default function ConfirmModal({ open, title, message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) {
  if (!open) return null;

  return (
    <div className="riq-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="riq-modal-title">
      <div className="riq-modal">
        <h5 id="riq-modal-title" className="fw-bold mb-2" style={{ fontSize: '16px', color: 'var(--riq-navy)' }}>
          {title}
        </h5>
        <p className="text-muted mb-4" style={{ fontSize: '13.5px', lineHeight: 1.5 }}>
          {message}
        </p>
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="riq-btn riq-btn-secondary riq-btn-sm" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`riq-btn ${danger ? 'riq-btn-danger' : 'riq-btn-primary'} riq-btn-sm`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

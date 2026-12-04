import React from 'react';
import { Inbox } from 'lucide-react';

export default function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="text-center py-5 px-3">
      <div
        className="d-inline-flex align-items-center justify-content-center mb-3"
        style={{
          width: '44px',
          height: '44px',
          borderRadius: '9px',
          backgroundColor: 'var(--riq-secondary-blue)',
          color: 'var(--riq-primary)',
        }}
      >
        <Inbox size={20} />
      </div>
      <h6 className="fw-semibold mb-1" style={{ color: 'var(--riq-navy)' }}>
        {title || 'No matching records'}
      </h6>
      <p className="text-muted mb-3" style={{ fontSize: '13px', maxWidth: '380px', margin: '0 auto' }}>
        {description || 'Adjust your filters or trigger a new workflow to populate this view.'}
      </p>
      {actionLabel && onAction && (
        <button type="button" className="riq-btn riq-btn-secondary riq-btn-sm" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

import React from 'react';

export default function Loading({ message = 'Loading workspace telemetry...', rows = 4 }) {
  return (
    <div className="riq-card">
      <div className="d-flex align-items-center gap-2 mb-3 text-muted" style={{ fontSize: '13px' }}>
        <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <div className="d-flex flex-column gap-2">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="riq-skeleton" style={{ height: '32px', width: `${96 - idx * 6}%` }} />
        ))}
      </div>
    </div>
  );
}

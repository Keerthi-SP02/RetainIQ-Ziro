import React from 'react';

export default function HealthScore({ score, max = 100, showBar = true }) {
  const num = Number(score || 0);
  const pct = Math.max(0, Math.min(100, (num / max) * 100));

  let barColor = 'var(--riq-success)';
  if (pct < 45) barColor = 'var(--riq-critical)';
  else if (pct < 75) barColor = 'var(--riq-warning)';

  return (
    <div className="d-flex align-items-center gap-2" style={{ minWidth: showBar ? '105px' : 'auto' }}>
      <span className="font-mono-num fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)', minWidth: '30px' }}>
        {num}
      </span>
      {showBar && (
        <div className="riq-progress-track flex-grow-1" aria-label={`Health score ${num} out of ${max}`}>
          <div className="riq-progress-fill" style={{ width: `${pct}%`, backgroundColor: barColor }} />
        </div>
      )}
    </div>
  );
}

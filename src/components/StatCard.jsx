import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

export default function StatCard({ label, value, deltaText, trend = 'neutral', accentColor }) {
  const TrendIcon = trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus;
  const trendColor =
    trend === 'good'
      ? 'var(--riq-success)'
      : trend === 'bad'
      ? 'var(--riq-critical)'
      : 'var(--riq-muted)';

  return (
    <div className="riq-stat-card">
      <div className="riq-stat-label">{label}</div>
      <div className="riq-stat-value" style={accentColor ? { color: accentColor } : undefined}>
        {value}
      </div>
      {deltaText && (
        <div className="riq-stat-meta" style={{ color: trendColor }}>
          <TrendIcon size={13} />
          <span>{deltaText}</span>
        </div>
      )}
    </div>
  );
}

import React from 'react';
import { CheckCircle2, AlertTriangle, AlertOctagon } from 'lucide-react';

export default function RiskBadge({ level }) {
  const normalized = (level || 'Low').toLowerCase();
  if (normalized === 'critical') {
    return (
      <span className="riq-risk-text riq-risk-critical">
        <AlertOctagon size={14} strokeWidth={2.2} />
        <span>Critical</span>
      </span>
    );
  }
  if (normalized === 'medium') {
    return (
      <span className="riq-risk-text riq-risk-medium">
        <AlertTriangle size={14} strokeWidth={2.2} />
        <span>Medium</span>
      </span>
    );
  }
  return (
    <span className="riq-risk-text riq-risk-low">
      <CheckCircle2 size={14} strokeWidth={2.2} />
      <span>Low</span>
    </span>
  );
}

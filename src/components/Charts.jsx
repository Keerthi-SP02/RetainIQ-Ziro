import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatINR, formatINRCompact } from '../services/formatters';

const RISK_COLORS = {
  Low: '#268568',
  Medium: '#D99A32',
  Critical: '#C84C55',
};

const TOOLTIP_STYLE = {
  borderRadius: '7px',
  border: '1px solid var(--riq-border)',
  backgroundColor: 'var(--riq-card)',
  color: 'var(--riq-text)',
  fontSize: '12.5px',
};

export function HealthDistributionDonut({ data = [] }) {
  const total = data.reduce((sum, item) => sum + (item.value || 0), 0);

  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={86}
            paddingAngle={2}
            stroke="var(--riq-card)"
            strokeWidth={2}
          >
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color || 'var(--riq-primary)'} />
            ))}
          </Pie>
          <Tooltip
            formatter={(val, name) => [`${val} accounts (${total ? Math.round((val / total) * 100) : 0}%)`, name]}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: 'var(--riq-text)' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeeklyEngagementLineChart({ data = [], dataKey = 'avg_logins', label = 'Avg Weekly Logins' }) {
  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--riq-chart-grid)" vertical={false} />
          <XAxis dataKey="week" tick={{ fontSize: 11.5, fill: 'var(--riq-chart-axis)' }} axisLine={{ stroke: 'var(--riq-border)' }} tickLine={false} />
          <YAxis tick={{ fontSize: 11.5, fill: 'var(--riq-chart-axis)' }} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={(val) => [val, label]}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: 'var(--riq-text)' }}
          />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke="var(--riq-primary)"
            strokeWidth={2.4}
            dot={{ r: 3.5, fill: 'var(--riq-primary)', strokeWidth: 0 }}
            activeDot={{ r: 5, fill: 'var(--riq-chart-dot-active)' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChurnRiskBarChart({ data = [] }) {
  return (
    <div style={{ width: '100%', height: 250 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--riq-chart-grid)" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11.5, fill: 'var(--riq-chart-axis)' }} axisLine={{ stroke: 'var(--riq-border)' }} tickLine={false} />
          <YAxis type="category" dataKey="company_name" width={132} tick={{ fontSize: 11.5, fill: 'var(--riq-chart-label)' }} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={(val) => [`${val}%`, 'Heuristic Churn Risk']}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: 'var(--riq-text)' }}
          />
          <Bar dataKey="churn_probability" radius={[0, 4, 4, 0]} barSize={16}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={RISK_COLORS[entry.risk_level] || 'var(--riq-primary)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RevenueAtRiskBarChart({ data = [] }) {
  return (
    <div style={{ width: '100%', height: 250 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 8, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--riq-chart-grid)" vertical={false} />
          <XAxis
            dataKey="company_name"
            tick={{ fontSize: 11, fill: 'var(--riq-chart-axis)' }}
            interval={0}
            angle={-18}
            textAnchor="end"
            height={48}
            axisLine={{ stroke: 'var(--riq-border)' }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatINRCompact(v)}
            tick={{ fontSize: 11.5, fill: 'var(--riq-chart-axis)' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(val) => [formatINR(val), 'Annual Contract Value']}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: 'var(--riq-text)' }}
          />
          <Bar dataKey="acv" radius={[4, 4, 0, 0]} barSize={26}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={RISK_COLORS[entry.risk_level] || 'var(--riq-primary)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimulationComparisonChart({ data = [] }) {
  return (
    <div style={{ width: '100%', height: 250 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--riq-chart-grid)" vertical={false} />
          <XAxis dataKey="category" tick={{ fontSize: 11, fill: 'var(--riq-chart-axis)' }} axisLine={{ stroke: 'var(--riq-border)' }} tickLine={false} />
          <YAxis tick={{ fontSize: 11.5, fill: 'var(--riq-chart-axis)' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: 'var(--riq-text)' }} />
          <Bar dataKey="before" name="Current Score" fill="#64748B" radius={[3, 3, 0, 0]} barSize={18} />
          <Bar dataKey="after" name="Simulated Score" fill="var(--riq-primary)" radius={[3, 3, 0, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

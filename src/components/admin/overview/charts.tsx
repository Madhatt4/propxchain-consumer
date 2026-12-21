// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ChartBar } from './overviewData';
import './overview.css';

interface PanelProps {
  title: string;
  source: string;
  link?: { label: string; to: string };
  className?: string;
  children: ReactNode;
}

export function Panel({ title, source, link, className = '', children }: PanelProps): JSX.Element {
  return (
    <section aria-label={title} className={`ov-panel ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[var(--text-main)]">{title}</h2>
          <p className="text-xs text-[var(--text-secondary)]">{source}</p>
        </div>
        {link && (
          <Link to={link.to} className="inline-flex min-h-11 shrink-0 items-start text-sm font-medium text-[var(--px-primary)] hover:underline">
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function PanelNote({ children }: { children: ReactNode }): JSX.Element {
  return <p className="py-6 text-center text-sm text-[var(--text-secondary)]">{children}</p>;
}

export function ColumnChart({ bars, label, period }: { bars: ChartBar[]; label: string; period: string }): JSX.Element {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const peak = Math.max(...bars.map((bar) => bar.value), 1);
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  const active = bars.find((bar) => bar.key === activeKey);
  return (
    <figure aria-label={label}>
      <figcaption className="mb-2 min-h-5 text-sm text-[var(--text-main)]">
        {active ? active.detail : `${total.toLocaleString('en-GB')} in the last ${period}`}
      </figcaption>
      <div className="flex h-36 items-stretch gap-0.5 border-b border-[var(--border-color)]" onMouseLeave={() => setActiveKey(null)}>
        {bars.map((bar) => (
          <button
            key={bar.key}
            type="button"
            aria-label={bar.detail}
            onMouseEnter={() => setActiveKey(bar.key)}
            onFocus={() => setActiveKey(bar.key)}
            onClick={() => setActiveKey(bar.key)}
            className="group flex min-w-0 flex-1 items-end justify-center"
          >
            <span
              className={`ov-column ${activeKey && activeKey !== bar.key ? 'opacity-40' : ''}`}
              style={{ height: bar.value === 0 ? 0 : `max(3px, ${(bar.value / peak) * 100}%)` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-[var(--text-secondary)]">
        <span>{bars[0]?.label}</span>
        <span>{bars[bars.length - 1]?.label}</span>
      </div>
    </figure>
  );
}

export interface BarRow {
  key: string;
  label: string;
  value: number | null;
  display: string;
  note?: string;
  tone?: 'normal' | 'warning' | 'critical';
}

export function BarList({ rows, scaleMax, marker }: { rows: BarRow[]; scaleMax?: number; marker?: number }): JSX.Element {
  const max = scaleMax ?? Math.max(...rows.map((row) => row.value ?? 0), 1);
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-[var(--text-main)]">{row.label}</span>
            <span className="shrink-0 text-[var(--text-secondary)]">
              {row.note && <span className="mr-2 text-xs">{row.note}</span>}
              <span className="font-medium tabular-nums text-[var(--text-main)]">{row.display}</span>
            </span>
          </div>
          <div className="ov-track">
            <span className={`ov-bar ov-bar--${row.tone ?? 'normal'}`} style={{ width: `${Math.min((row.value ?? 0) / max, 1) * 100}%` }} />
            {marker !== undefined && <span className="ov-marker" style={{ left: `${(marker / max) * 100}%` }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

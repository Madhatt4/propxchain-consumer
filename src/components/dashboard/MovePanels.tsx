// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactElement } from 'react';
import { Hourglass } from 'lucide-react';

import { describeStall, type DealStall } from '@/services/stall.service';

const PANEL_CLASS = 'flex flex-col gap-2 rounded-lg border border-[var(--border-color)] p-4';
const HEADING_CLASS = 'm-0 text-base font-semibold text-[var(--text-main)]';

export function WaitingOnPanel({ shown, hidden }: { shown: DealStall[]; hidden: number }): ReactElement | null {
  if (shown.length === 0) return null;
  return (
    <section className={PANEL_CLASS} aria-label="Waiting on others" data-testid="waiting-on">
      <h3 className={HEADING_CLASS}>Waiting on others</h3>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {shown.map((stall) => (
          <li key={`${stall.signal}|${stall.owner}`} className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
            <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
            <span>{describeStall(stall)}</span>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="m-0 text-xs text-[var(--text-secondary)]">+{hidden} more waiting</p>}
    </section>
  );
}

export function SinceLastLooked({ changes, since }: { changes: string[]; since: number }): ReactElement | null {
  if (changes.length === 0) return null;
  const date = new Date(since).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <section className={PANEL_CLASS} aria-label="Since you last looked" data-testid="since-last-looked">
      <h3 className={HEADING_CLASS}>
        Since you last looked <span className="text-xs font-normal text-[var(--text-secondary)]">({date})</span>
      </h3>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-[var(--text-secondary)]">
        {changes.map((change, index) => (
          <li key={`${index}-${change}`}>{change}</li>
        ))}
      </ul>
    </section>
  );
}

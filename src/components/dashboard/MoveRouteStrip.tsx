// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactElement } from 'react';

import { cn } from '@/lib/utils';

import type { StageConfig } from '@/types/stage.types';

import { routeHeadline, summariseRoute, type RouteSegmentState } from './moveRoute';

const SEGMENT_CLASS: Record<RouteSegmentState, string> = {
  done: 'bg-teal-600 dark:bg-teal-400',
  current: 'bg-teal-300 dark:bg-teal-700',
  todo: 'bg-[var(--border-color)]',
};

const STATE_LABEL: Record<RouteSegmentState, string> = { done: 'done', current: 'next', todo: 'to do' };

interface RouteFlow {
  stages: StageConfig[];
  isLoading: boolean;
  error: string | null;
  accessDenied: boolean;
}

export function MoveRouteStrip({ flow }: { flow: RouteFlow }): ReactElement | null {
  const { stages, isLoading, error, accessDenied } = flow;
  if (isLoading) return <p className="m-0 text-sm text-[var(--text-secondary)]">Loading the route…</p>;
  if (accessDenied) return null;
  if (error) return <p className="m-0 text-sm text-[var(--text-secondary)]">The route could not load just now.</p>;
  const summary = summariseRoute(stages);
  if (summary.total === 0) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="move-route-strip">
      <p className="m-0 text-sm font-medium text-[var(--text-main)]">{routeHeadline(summary)}</p>
      <ol className="m-0 flex list-none gap-[3px] p-0" aria-label="Route">
        {summary.segments.map((segment) => (
          <li
            key={segment.id}
            title={segment.title}
            data-state={segment.state}
            className={cn('h-1.5 flex-1 rounded-full', SEGMENT_CLASS[segment.state])}
          >
            <span className="sr-only">{segment.title}, {STATE_LABEL[segment.state]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

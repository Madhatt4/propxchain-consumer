// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { ArrowDown, ArrowRight } from 'lucide-react';
import { Fragment } from 'react';
import { Link } from 'react-router-dom';

export type NodeState = 'ok' | 'warning' | 'critical' | 'unknown';

export interface MapNode {
  name: string;
  holds: string;
  figure: string | null;
  state: NodeState;
  to: string;
}

export interface MapLane {
  title: string;
  caption: string;
  nodes: MapNode[];
  isWide?: boolean;
}

const STATE_LABEL: Record<NodeState, string> = {
  ok: 'Working',
  warning: 'Check soon',
  critical: 'Needs attention',
  unknown: 'No reading',
};

function Node({ node }: { node: MapNode }): JSX.Element {
  return (
    <Link
      to={node.to}
      className="flex min-w-0 flex-col rounded-lg border border-[var(--border-color)] bg-[var(--bg-section)] p-3 transition-colors hover:border-[var(--px-primary)]"
    >
      <span className="flex items-baseline gap-2 text-sm font-medium text-[var(--text-main)]">
        <span className={`ov-dot ov-dot--${node.state}`} aria-hidden="true" />
        <span className="min-w-0 break-words">{node.name}</span>
      </span>
      <span className="mt-0.5 text-xs text-[var(--text-secondary)]">{node.holds}</span>
      <span className="mt-2 text-sm text-[var(--text-main)]">{node.figure ?? 'No reading'}</span>
      <span className="sr-only">{STATE_LABEL[node.state]}</span>
    </Link>
  );
}

export function SystemMap({ lanes }: { lanes: MapLane[] }): JSX.Element {
  return (
    <>
      <div className="flex flex-col items-stretch gap-3 xl:flex-row">
        {lanes.map((lane, index) => (
          <Fragment key={lane.title}>
            {index > 0 && (
              <span className="flex items-center justify-center text-[var(--text-secondary)]" aria-hidden="true">
                <ArrowRight className="hidden h-5 w-5 xl:block" />
                <ArrowDown className="h-5 w-5 xl:hidden" />
              </span>
            )}
            <div className={`min-w-0 rounded-xl border border-[var(--border-color)] p-3 ${lane.isWide ? 'xl:flex-[3]' : 'xl:flex-1'}`}>
              <h3 className="text-sm font-semibold text-[var(--text-main)]">{lane.title}</h3>
              <p className="mb-3 text-xs text-[var(--text-secondary)]">{lane.caption}</p>
              <div className={`grid gap-2 ${lane.isWide ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 xl:grid-cols-1'}`}>
                {lane.nodes.map((node) => (
                  <Node key={node.name} node={node} />
                ))}
              </div>
            </div>
          </Fragment>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--text-secondary)]">
        {(Object.keys(STATE_LABEL) as NodeState[]).map((state) => (
          <li key={state} className="flex items-center gap-1.5">
            <span className={`ov-dot ov-dot--${state}`} aria-hidden="true" />
            {STATE_LABEL[state]}
          </li>
        ))}
      </ul>
    </>
  );
}

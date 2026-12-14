// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { Link } from 'react-router-dom';

import { useMoveBrief } from '@/hooks/useMoveBrief';
import { MOVE_HOME_LABEL, type MoveHome, type MoveTask } from '@/lib/moveBrief';
import { dealPagePath, type MoveDeal, type MovePair } from '@/lib/moveLinks';

import type { ReactElement } from 'react';

const HEADING = 'm-0 pb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-gray-500 dark:text-slate-400';
const NOTE = 'm-0 text-sm text-gray-500 dark:text-slate-400';
const HOME_TAG = 'rounded-full bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300';
const OPEN_LINK =
  'inline-flex min-h-11 items-center text-sm font-semibold text-teal-700 underline-offset-2 hover:underline dark:text-teal-300';
const OPEN_LABEL: Record<MoveHome, string> = { sale: 'Open your sale', purchase: 'Open your purchase' };

interface MoveBriefPanelProps {
  pair: MovePair<MoveDeal>;
  currentHome: MoveHome;
  refreshKey?: number | string;
}

const NOTHING_NEEDED = 'Nothing is needed from you today.';
const LIST_MAY_BE_SHORT = 'We could not check both sides, so there may be more to do. Try again in a moment.';

interface TaskRowProps {
  pair: MovePair<MoveDeal>;
  currentHome: MoveHome;
  task: MoveTask;
}

function TaskRow({ task, pair, currentHome }: TaskRowProps): ReactElement {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-gray-200 py-2 first:border-t-0 dark:border-slate-700/40">
      <div className="min-w-0">
        <p className="m-0 flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-900 dark:text-slate-100">
          <span className={HOME_TAG}>{MOVE_HOME_LABEL[task.home]}</span>
          {task.label}
        </p>
        <p className={NOTE}>{task.why}</p>
      </div>
      {task.home === currentHome ? (
        <span className={NOTE}>On this page</span>
      ) : (
        <Link to={dealPagePath(pair[task.home])} className={OPEN_LINK}>
          {OPEN_LABEL[task.home]}
        </Link>
      )}
    </li>
  );
}

export function MoveBriefPanel({ pair, currentHome, refreshKey }: MoveBriefPanelProps): ReactElement {
  const state = useMoveBrief(String(pair.sale.id), String(pair.purchase.id), refreshKey);

  if (state.kind === 'loading') {
    return <p role="status" className={`${NOTE} px-3 py-4`}>Checking where your move is up to…</p>;
  }

  const { lines, tasks, isEverySideChecked } = state.brief;
  return (
    <div className="grid gap-4 px-3 pb-2 pt-3 md:grid-cols-2">
      <section aria-label="Where your move is up to">
        <h2 className={HEADING}>Where your move is up to</h2>
        {lines.map((line) => (
          <p key={line.home} className="m-0 pb-1 text-sm text-gray-700 dark:text-slate-200">
            <strong>{MOVE_HOME_LABEL[line.home]}:</strong> {line.text}
          </p>
        ))}
      </section>
      <section aria-label="What you can do next">
        <h2 className={HEADING}>What you can do next</h2>
        {!isEverySideChecked && <p className={NOTE}>{LIST_MAY_BE_SHORT}</p>}
        {tasks.length === 0 ? (
          isEverySideChecked && <p className={NOTE}>{NOTHING_NEEDED}</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {tasks.map((task) => (
              <TaskRow key={task.key} task={task} pair={pair} currentHome={currentHome} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

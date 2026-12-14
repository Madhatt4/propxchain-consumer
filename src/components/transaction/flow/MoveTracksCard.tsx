// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { Link } from 'react-router-dom';

import { dealPagePath, type MoveDeal, type MovePair } from '@/lib/moveLinks';
import { cn } from '@/lib/utils';

import { LinkedDealRoute } from './LinkedDealRoute';
import { MoveBriefPanel } from './MoveBriefPanel';
import { ROUTE_CARD_CLASS } from './StageTabs';

import type { ReactElement, ReactNode } from 'react';

type Home = 'sale' | 'purchase';

const HOMES: readonly Home[] = ['sale', 'purchase'];
const HOME_LABEL: Record<Home, string> = { sale: 'Your sale', purchase: 'Your purchase' };

const SWITCH_LINK =
  'inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold no-underline transition-colors duration-200 ease-out';
const SWITCH_CURRENT = 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-900';
const SWITCH_OTHER = 'text-gray-600 hover:bg-teal-500/10 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-300';

const addressOf = (deal: MoveDeal): string => deal.propertyAddress || 'address not set yet';

interface HomeSwitchProps {
  pair: MovePair<MoveDeal>;
  currentHome: Home;
}

function HomeSwitch({ pair, currentHome }: HomeSwitchProps): ReactElement {
  return (
    <nav
      aria-label="Switch between your sale and your purchase"
      className="inline-flex gap-1 rounded-full border border-gray-200 p-1 dark:border-slate-700/40"
    >
      {HOMES.map((home) => (
        <Link
          key={home}
          to={dealPagePath(pair[home])}
          aria-current={home === currentHome ? 'page' : undefined}
          className={cn(SWITCH_LINK, home === currentHome ? SWITCH_CURRENT : SWITCH_OTHER)}
        >
          {HOME_LABEL[home]}
        </Link>
      ))}
    </nav>
  );
}

interface MoveTracksCardProps {
  pair: MovePair<MoveDeal>;
  currentDealId: string;
  ownRoute: ReactNode;
  refreshKey?: number | string;
}

export function MoveTracksCard({ pair, currentDealId, ownRoute, refreshKey }: MoveTracksCardProps): ReactElement {
  const currentHome: Home = String(pair.sale.id) === currentDealId ? 'sale' : 'purchase';

  return (
    <section aria-label="Your move: your sale and your purchase" className={ROUTE_CARD_CLASS}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-1 pt-2">
        <p className="m-0 text-sm text-gray-600 dark:text-slate-300">
          Your sale and your purchase are one move, so both routes are here.
        </p>
        <HomeSwitch pair={pair} currentHome={currentHome} />
      </div>
      {HOMES.map((home, index) => (
        <div key={home} className={cn(index > 0 && 'mt-2 border-t border-gray-200 pt-2 dark:border-slate-700/40')}>
          <h2 className="m-0 px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-gray-500 dark:text-slate-400">
            {HOME_LABEL[home]} · {addressOf(pair[home])}
            {home === currentHome && <span className="text-teal-700 dark:text-teal-300"> · on this page</span>}
          </h2>
          {home === currentHome ? (
            ownRoute
          ) : (
            <LinkedDealRoute
              dealId={String(pair[home].id)}
              dealPath={dealPagePath(pair[home])}
              label={`${HOME_LABEL[home]}, ${addressOf(pair[home])}`}
            />
          )}
        </div>
      ))}
      <div className="mt-2 border-t border-gray-200 dark:border-slate-700/40">
        <MoveBriefPanel pair={pair} currentHome={currentHome} refreshKey={refreshKey} />
      </div>
    </section>
  );
}

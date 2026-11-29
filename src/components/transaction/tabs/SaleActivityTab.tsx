// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useState } from 'react';

import { loadSaleActivity, type SaleActivity, type SellerOffer, type SellerViewing } from '@/services/saleActivity.service';
import type { TransactionTabProps } from './transactionTabs.config';

const POUNDS = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const WHEN = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const VIEWING_STATUS: Readonly<Record<string, string>> = { booked: 'Booked', done: 'Took place', cancelled: 'Cancelled', no_show: 'The buyer did not come' };
const VIEWING_TYPE: Readonly<Record<string, string>> = { accompanied: 'Shown by the estate agent', unaccompanied: 'Shown by you', virtual: 'Video viewing' };
const OFFER_STATUS: Readonly<Record<string, string>> = {
  received: 'Waiting for your decision', accepted: 'You accepted it', rejected: 'You declined it', withdrawn: 'The buyer withdrew it',
  superseded: 'Replaced by a later agreed offer', fallen_through: 'The sale fell through',
};
const FUNDING: Readonly<Record<string, string>> = { cash: 'Cash buyer', mortgage_agreed: 'Mortgage agreed in principle', mortgage_needed: 'Needs a mortgage, not yet arranged' };
const POSITION: Readonly<Record<string, string>> = {
  nothing_to_sell: 'Nothing to sell', sold_stc: 'Own property sold, subject to contract', on_market: 'Own property on the market', not_on_market: 'Own property not on the market yet',
};
const MUTED = 'text-sm text-gray-500 dark:text-slate-400';
const ROW = 'border-b border-gray-100 py-3 dark:border-slate-800';
const HEADING = 'text-base font-semibold text-gray-900 dark:text-slate-100';
const STRONG = 'text-sm font-medium text-gray-900 dark:text-slate-100';

type Loaded = Extract<SaleActivity, { outcome: 'ok' }>;

function when(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : WHEN.format(date);
}

function ViewingRow({ viewing, agency }: { viewing: SellerViewing; agency: string }): JSX.Element {
  const isOver = viewing.status === 'done';
  return (
    <li className={ROW}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className={STRONG}>{when(viewing.startsAt)}</span>
        <span className="text-sm text-gray-900 dark:text-slate-100">{viewing.viewer ?? 'A buyer'}</span>
        <span className={'ml-auto ' + STRONG}>{VIEWING_STATUS[viewing.status] ?? viewing.status}</span>
      </div>
      <p className={MUTED}>{VIEWING_TYPE[viewing.viewingType] ?? viewing.viewingType}</p>
      {viewing.feedback && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700 dark:text-slate-300">{viewing.feedback}</p>}
      {isOver && !viewing.feedback && <p className={'mt-1 ' + MUTED}>{'No feedback from ' + (agency || 'your estate agent') + ' yet'}</p>}
    </li>
  );
}

function OfferRow({ offer }: { offer: SellerOffer }): JSX.Element {
  const facts = [offer.funding ? FUNDING[offer.funding] : null, offer.position ? POSITION[offer.position] : null].filter(Boolean).join(' · ');
  return (
    <li className={ROW}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="text-base font-semibold text-gray-900 dark:text-slate-100">{POUNDS.format(offer.amount)}</span>
        <span className="text-sm text-gray-900 dark:text-slate-100">{offer.buyer ?? 'A buyer'}</span>
        <span className={'ml-auto ' + STRONG}>{OFFER_STATUS[offer.status] ?? offer.status}</span>
      </div>
      <p className={MUTED}>{'Received ' + when(offer.receivedAt)}</p>
      {facts && <p className={MUTED}>{facts}</p>}
    </li>
  );
}

function Activity({ activity }: { activity: Loaded }): JSX.Element {
  const agency = activity.agency || 'your estate agent';
  return (
    <div className="space-y-8">
      <section aria-labelledby="sale-activity-viewings">
        <h3 id="sale-activity-viewings" className={HEADING}>Viewings</h3>
        <p className={MUTED}>{'Booked by ' + agency + '. Feedback appears here once they pass it on. A buyer is named only once you have accepted their offer.'}</p>
        {activity.viewings.length === 0
          ? <p className={'mt-3 ' + MUTED}>No viewings yet.</p>
          : <ul aria-label="Viewings" className="mt-1">{activity.viewings.map((viewing, index) => <ViewingRow key={viewing.startsAt + index} viewing={viewing} agency={activity.agency} />)}</ul>}
      </section>
      <section aria-labelledby="sale-activity-offers">
        <h3 id="sale-activity-offers" className={HEADING}>Offers</h3>
        <p className={MUTED}>{'To accept or decline an offer, tell ' + agency + '. Nothing is agreed until you do.'}</p>
        {activity.offers.length === 0
          ? <p className={'mt-3 ' + MUTED}>No offers yet.</p>
          : <ul aria-label="Offers" className="mt-1">{activity.offers.map((offer, index) => <OfferRow key={offer.receivedAt + index} offer={offer} />)}</ul>}
      </section>
    </div>
  );
}

export function SaleActivityTab({ transactionId }: TransactionTabProps): JSX.Element {
  const [activity, setActivity] = useState<SaleActivity | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    setActivity(null);
    setFailure(null);
    loadSaleActivity(transactionId)
      .then((loaded) => { if (isActive) setActivity(loaded); })
      .catch((err: unknown) => { if (isActive) setFailure(err instanceof Error ? err.message : 'Viewings and offers could not be loaded. Try again.'); });
    return () => {
      isActive = false;
    };
  }, [transactionId]);

  if (failure) return <p role="alert" className="text-sm text-red-600 dark:text-red-400">{failure}</p>;
  if (activity === null) return <p role="status" className={MUTED}>Loading viewings and offers...</p>;
  if (activity.outcome === 'forbidden') return <p className={MUTED}>Viewings and offers are shown to the seller&apos;s side only.</p>;
  if (activity.outcome === 'no_agent') {
    return <p className={MUTED}>No estate agent is running this sale on PropXchain, so there are no viewings or offers to show here. When your estate agent uses PropXchain, theirs appear here.</p>;
  }
  return <Activity activity={activity} />;
}

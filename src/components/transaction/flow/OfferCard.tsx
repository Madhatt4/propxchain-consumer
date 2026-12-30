// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { directSaleKey, useDirectSale } from '@/hooks/useDirectSale';
import {
  acceptDirectOffer, endDirectSale, resendOfferInvite, withdrawDirectOffer,
  type AcceptedOffer, type NewOffer, type OfferOutcome,
} from '@/services/directOffer.service';
import { checkOffer, inPounds, type OfferDraft } from './offerForm';

const CARD = "space-y-3 rounded-xl border border-teal-500/30 bg-teal-50 p-4 font-['DM_Sans'] text-sm text-stone-800 dark:bg-teal-950/40 dark:text-slate-200";
const HEADING = "font-['Fraunces'] text-lg font-semibold text-stone-900 dark:text-white";
const MUTED = 'text-xs text-stone-600 dark:text-slate-400';
const PRIMARY = 'min-h-11 w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50';
const LINK = 'min-h-11 text-sm font-medium text-teal-700 underline disabled:opacity-50 dark:text-teal-300';
const INPUT = 'mt-1 block min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base font-normal text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const EMPTY_DRAFT: OfferDraft = { buyerName: '', buyerEmail: '', price: '' };
const NOT_SENT = 'The offer is accepted, but the invite didn’t send. Send it again in a minute.';
const NO_PRICE = 'The agreed price hasn’t reached the deal yet. Try again in a minute.';
const PLACE_TAKEN = 'Someone has already joined this deal with the invite, but hasn’t opened it yet. Ask your buyer to sign in and open the deal. If it isn’t them, remove them and accept the offer again.';

type Panel = 'none' | 'form' | 'taken' | 'removing' | 'ending' | 'ended';

interface OfferCardProps {
  transactionId: string;
  isPropertyListed: boolean;
  isSeller: boolean;
  onChanged: () => void;
  soldElsewhere: ReactNode;
}

interface OfferFormProps {
  isBusy: boolean;
  onAccept: (offer: NewOffer) => void;
  onCancel: () => void;
}

function OfferForm({ isBusy, onAccept, onCancel }: OfferFormProps): JSX.Element {
  const id = useId();
  const [draft, setDraft] = useState<OfferDraft>(EMPTY_DRAFT);
  const [problem, setProblem] = useState<string | null>(null);
  const change = (patch: Partial<OfferDraft>): void => setDraft((current) => ({ ...current, ...patch }));
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const checked = checkOffer(draft);
    setProblem(checked.ok ? null : checked.problem);
    if (checked.ok) onAccept(checked.offer);
  };
  return (
    <form className="space-y-3" noValidate onSubmit={submit}>
      <h3 className={HEADING}>Accept an offer</h3>
      <label htmlFor={`${id}-name`} className="block font-medium">Buyer’s name
        <input id={`${id}-name`} autoComplete="off" className={INPUT} value={draft.buyerName} onChange={(e) => change({ buyerName: e.target.value })} />
      </label>
      <label htmlFor={`${id}-email`} className="block font-medium">Buyer’s email
        <input id={`${id}-email`} type="email" autoComplete="off" className={INPUT} value={draft.buyerEmail} onChange={(e) => change({ buyerEmail: e.target.value })} />
      </label>
      <label htmlFor={`${id}-price`} className="block font-medium">Agreed price
        <input id={`${id}-price`} inputMode="numeric" autoComplete="off" placeholder="£" className={INPUT} value={draft.price} onChange={(e) => change({ price: e.target.value })} />
      </label>
      <p className={MUTED}>We’ll email them an invite. The sale is agreed once they join. Nothing is legally binding until contracts are exchanged.</p>
      {problem && <p role="alert" className="font-medium text-red-700 dark:text-red-400">{problem}</p>}
      <button type="submit" disabled={isBusy} className={PRIMARY}>{isBusy ? 'Sending…' : 'Accept and email the buyer'}</button>
      <button type="button" disabled={isBusy} className={LINK} onClick={onCancel}>Cancel</button>
    </form>
  );
}

function OfferFacts({ offer }: { offer: AcceptedOffer }): JSX.Element {
  const rows = [['Buyer', offer.buyerName], ['Email', offer.buyerEmail], ['Agreed price', inPounds(offer.amount)]] as const;
  return (
    <dl className="divide-y divide-teal-500/20">
      {rows.map(([term, value]) => (
        <div key={term} className="flex justify-between gap-3 py-1.5">
          <dt className="text-stone-600 dark:text-slate-400">{term}</dt>
          <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function noticeOf(outcome: OfferOutcome, sent: string | null): string | null {
  if (outcome.isPlaceTaken) return PLACE_TAKEN;
  if (!outcome.hasBuyerJoined && !outcome.isInvited) return NOT_SENT;
  return outcome.isPriceRecorded ? sent : NO_PRICE;
}

function after(outcome: OfferOutcome, sent: string | null): { panel: Panel; notice: string | null } {
  return { panel: outcome.isPlaceTaken ? 'taken' : 'none', notice: noticeOf(outcome, sent) };
}

export function OfferCard({ transactionId, isPropertyListed, isSeller, onChanged, soldElsewhere }: OfferCardProps): JSX.Element | null {
  const queryClient = useQueryClient();
  const sale = useDirectSale(transactionId);
  const [panel, setPanel] = useState<Panel>('none');
  const [notice, setNotice] = useState<string | null>(null);
  const card = useRef<HTMLElement>(null);
  const refresh = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: directSaleKey(transactionId) });
    void queryClient.invalidateQueries({ queryKey: ['deal-parties', transactionId] });
    onChanged();
  };
  const action = useMutation({
    mutationFn: (work: () => Promise<{ panel: Panel; notice: string | null }>) => work(),
    retry: false,
    onMutate: () => setNotice(null),
    onSuccess: async (next) => { await refresh(); setPanel(next.panel); setNotice(next.notice); card.current?.focus(); },
    onError: () => refresh(),
  });
  const isBusy = action.isPending;
  const show = (next: Panel): void => { action.reset(); setNotice(null); setPanel(next); card.current?.focus(); };
  const accept = (offer: NewOffer): void => action.mutate(async () => after(await acceptDirectOffer(transactionId, offer), null));
  const resend = (): void => action.mutate(async () => after(await resendOfferInvite(transactionId), 'Invite sent again.'));
  const retryPrice = (): void => action.mutate(async () => after(await resendOfferInvite(transactionId), null));
  const withdraw = (): void => action.mutate(async () => { await withdrawDirectOffer(transactionId); return { panel: 'none', notice: null }; });
  const end = (): void => action.mutate(async () => { await endDirectSale(transactionId); return { panel: 'ended', notice: null }; });

  if (sale.isPending) return null;
  if (!sale.data) {
    return (
      <section aria-label="Your offer" className={CARD}>
        <p role="alert">We couldn’t load your offer just now.</p>
        <button type="button" className={LINK} onClick={() => void sale.refetch()}>Try again</button>
      </section>
    );
  }
  if (sale.data.runBy === 'others') return <>{soldElsewhere}</>;
  if (sale.data.runBy === 'unknown' && isSeller && isPropertyListed) {
    return (
      <section aria-label="Your offer" className={CARD}>
        <p role="status">We’re still setting up offers on this deal. Refresh the page if this doesn’t clear.</p>
      </section>
    );
  }
  if (sale.data.runBy !== 'seller') return null;
  const { offer, hasBuyerJoined } = sale.data;
  if (!isPropertyListed && !offer && !hasBuyerJoined) return null;

  const body = ((): JSX.Element => {
    if (offer && !hasBuyerJoined && panel === 'removing') {
      return (
        <>
          <h3 className={HEADING}>Remove whoever joined?</h3>
          <p>Someone has joined with the invite, but we can’t confirm who. If this is your buyer, removing them ends their access to the deal. The accepted offer ends too, and you can then accept it again.</p>
          <button type="button" disabled={isBusy} className={PRIMARY} onClick={end}>{isBusy ? 'Removing…' : 'Yes, remove them'}</button>
          <button type="button" disabled={isBusy} className={LINK} onClick={() => show('none')}>No, leave them</button>
        </>
      );
    }
    if (hasBuyerJoined && panel === 'ending') {
      return (
        <>
          <h3 className={HEADING}>Has your buyer pulled out?</h3>
          <p>They’ll lose access to this deal and the sale agreed date will be cleared. The history stays on the audit trail. You can then accept another offer.</p>
          <button type="button" disabled={isBusy} className={PRIMARY} onClick={end}>{isBusy ? 'Removing…' : 'Yes, remove the buyer'}</button>
          <button type="button" disabled={isBusy} className={LINK} onClick={() => show('none')}>No, keep the sale</button>
        </>
      );
    }
    if (hasBuyerJoined) {
      return (
        <>
          <h3 className={HEADING}>Your buyer has joined</h3>
          {offer && <OfferFacts offer={offer} />}
          {offer && <p>The sale is agreed. We’ve emailed you both.</p>}
          {notice === NO_PRICE && <button type="button" disabled={isBusy} className={PRIMARY} onClick={retryPrice}>{isBusy ? 'Working…' : 'Try the price again'}</button>}
          <button type="button" className={LINK} onClick={() => show('ending')}>My buyer has pulled out</button>
        </>
      );
    }
    if (offer) {
      return (
        <>
          <h3 className={HEADING}>Waiting for your buyer to join</h3>
          <OfferFacts offer={offer} />
          <p>The sale will be marked as agreed on the day they join.</p>
          <button type="button" disabled={isBusy} className={PRIMARY} onClick={resend}>{isBusy ? 'Working…' : 'Send the invite again'}</button>
          {panel === 'taken'
            ? <button type="button" disabled={isBusy} className={LINK} onClick={() => show('removing')}>Remove them from the deal</button>
            : <button type="button" disabled={isBusy} className={LINK} onClick={withdraw}>Take the offer back</button>}
        </>
      );
    }
    if (panel === 'form') return <OfferForm isBusy={isBusy} onAccept={accept} onCancel={() => show('none')} />;
    if (panel === 'ended') {
      return (
        <>
          <h3 className={HEADING}>Your last sale ended</h3>
          <p>The agreed date has been cleared. You can accept another offer when you’re ready.</p>
          <button type="button" className={PRIMARY} onClick={() => show('form')}>Accept another offer</button>
        </>
      );
    }
    return (
      <>
        <h3 className={HEADING}>Had an offer?</h3>
        <p>Accept it here and we’ll email your buyer an invite to join the sale.</p>
        <button type="button" className={PRIMARY} onClick={() => show('form')}>I’ve accepted an offer</button>
      </>
    );
  })();

  return (
    <section ref={card} tabIndex={-1} aria-label="Your offer" className={CARD}>
      {body}
      {notice && <p role="status" className="font-medium">{notice}</p>}
      {action.error && <p role="alert" className="font-medium text-red-700 dark:text-red-400">{action.error.message}</p>}
    </section>
  );
}

// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { directSaleKey } from '@/hooks/useDirectSale';
import { memorandumKey, useMemorandum } from '@/hooks/useMemorandum';
import {
  changeAgreedPrice, remindToSign, saveMemorandumDetails, sendMemorandum, signMemorandum,
  type DealMemorandum, type MemorandumTerms, type OwnDetails,
} from '@/services/memorandum.service';
import { BuyerDetailsForm, PriceForm, SendForm, SignForm, type PropertyFacts } from './memorandumForms';
import { CARD, HEADING, LINK, PRIMARY, PROBLEM } from './memorandumStyles';
import { TO_BE_CONFIRMED } from './memorandumWords';

type Panel = 'none' | 'details' | 'send' | 'price' | 'later';

interface MemorandumCardProps {
  transactionId: string;
  facts: PropertyFacts;
  isOnItsPage?: boolean;
}

function Progress({ memorandum }: { memorandum: DealMemorandum }): JSX.Element {
  const { content, stage } = memorandum;
  const rows: Array<[string, string]> = [
    ['Property', content?.property.address ? 'Added' : TO_BE_CONFIRMED],
    ['Agreed price', content ? 'Added' : TO_BE_CONFIRMED],
    ['Buyer', stage === 'waiting' ? 'Waiting to join' : 'Joined'],
    ['Conveyancers', content?.sellerConveyancer && content.buyerConveyancer ? 'Added' : TO_BE_CONFIRMED],
  ];
  return (
    <dl className="divide-y divide-teal-500/20">
      {rows.map(([term, value]) => (
        <div key={term} className="flex justify-between gap-3 py-1.5">
          <dt>{term}</dt>
          <dd className="text-right text-stone-600 dark:text-slate-400">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function headline({ stage, route, role, signatures, isExchanged, isOnLedger }: DealMemorandum): [string, string] {
  const hasSigned = (who: string): boolean => signatures.some((signature) => signature.role === who);
  const isSigned = hasSigned('seller') && hasSigned('buyer');
  if (isExchanged && !isSigned) {
    return ['Memorandum of sale', stage === 'issued' ? 'Contracts have been exchanged, so there’s nothing left to sign. This is kept as a record.' : 'Contracts have been exchanged, so this is no longer needed.'];
  }
  if (stage === 'waiting') {
    return route === 'agency'
      ? ['Memorandum of sale', 'The estate agent can send this once the buyer joins.']
      : ['Memorandum of sale', 'This fills itself in as the deal is added to. It can go out once the buyer joins.'];
  }
  if (stage === 'ready') {
    return ['Memorandum of sale', route === 'agency' ? 'The estate agent is getting this ready. You’ll be emailed when it’s sent.' : 'The seller is checking this. You’ll be emailed when it’s sent.'];
  }
  if (isSigned) return ['Signed by both sides', `The conveyancers can see it too.${isOnLedger ? ' It’s on the audit trail.' : ''}`];
  if (role === 'seller' && hasSigned('seller')) return ['You’ve signed', 'It’s waiting for your buyer to sign. The sale carries on in the meantime.'];
  if (role === 'buyer' && hasSigned('buyer')) return ['You’ve signed', 'It’s waiting for the seller to sign. The sale carries on in the meantime.'];
  return ['Memorandum of sale', 'It’s been sent, and is waiting to be signed. The sale carries on in the meantime.'];
}

const NEW_TERMS = 'The price or a name has changed since this was sent.';

export function MemorandumCard({ transactionId, facts, isOnItsPage = false }: MemorandumCardProps): JSX.Element | null {
  const queryClient = useQueryClient();
  const query = useMemorandum(transactionId);
  const card = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState<Panel>('none');
  const [notice, setNotice] = useState<string | null>(null);
  const action = useMutation({
    mutationFn: (work: () => Promise<{ next: DealMemorandum | null; notice: string | null }>) => work(),
    retry: false,
    onMutate: () => setNotice(null),
    onSuccess: ({ next, notice: said }) => {
      if (next) queryClient.setQueryData(memorandumKey(transactionId), next);
      setPanel('none');
      setNotice(said);
      card.current?.focus();
      void queryClient.invalidateQueries({ queryKey: directSaleKey(transactionId) });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: memorandumKey(transactionId) });
      void queryClient.invalidateQueries({ queryKey: directSaleKey(transactionId) });
    },
  });
  const isBusy = action.isPending;
  const show = (next: Panel): void => { action.reset(); setNotice(null); setPanel(next); card.current?.focus(); };
  const act = (work: () => Promise<DealMemorandum>, said: string | null): void => action.mutate(async () => ({ next: await work(), notice: said }));
  const saveDetails = (details: OwnDetails): void => act(() => saveMemorandumDetails(transactionId, details), 'Your details are saved.');
  const send = (details: OwnDetails, terms: MemorandumTerms): void => act(async () => {
    await saveMemorandumDetails(transactionId, details);
    return sendMemorandum(transactionId, terms);
  }, 'That’s saved, and anyone who needs to sign has been emailed.');
  const remind = (): void => action.mutate(async () => ({ next: null, notice: await remindToSign(transactionId) ? 'Reminder sent.' : 'The reminder didn’t send. Try again tomorrow.' }));

  const memorandum = query.data;
  if (query.isPending) return null;
  if (!memorandum) {
    return isOnItsPage ? (
      <section aria-label="Memorandum of sale" className={CARD}>
        <p role="alert">{query.error?.message ?? 'We couldn’t load the memorandum just now.'}</p>
        <button type="button" className={LINK} onClick={() => void query.refetch()}>Try again</button>
      </section>
    ) : null;
  }
  const { stage, role, content, signatures, canSend, canSign, signAs, myDetails, hasNewTerms } = memorandum;
  if (stage === 'none') return isOnItsPage ? <section aria-label="Memorandum of sale" className={CARD}><p>There’s no accepted offer on this deal, so there’s no memorandum yet.</p></section> : null;
  const isBuyer = role === 'buyer';
  const hasMySignature = signatures.some((signature) => signature.role === role);
  const isWaitingOnOther = hasMySignature && signatures.length < 2 && !memorandum.isExchanged;

  const body = ((): JSX.Element => {
    if (isBuyer && (panel === 'details' || (panel === 'none' && !myDetails?.fullName && stage !== 'waiting' && !memorandum.isExchanged))) {
      return <BuyerDetailsForm details={myDetails} isBusy={isBusy} onSave={saveDetails} onLater={() => show('later')} />;
    }
    if (canSend && (panel === 'send' || (stage === 'ready' && panel === 'none'))) {
      return <SendForm details={myDetails} content={content} facts={facts} isFirst={stage === 'ready'} isBusy={isBusy} onSend={send} onCancel={stage === 'ready' ? undefined : () => show('none')} />;
    }
    if (canSend && panel === 'price' && content) {
      return <PriceForm price={content.price} isBusy={isBusy} onChange={(amount) => act(() => changeAgreedPrice(transactionId, amount), 'The new version has been sent.')} onCancel={() => show('none')} />;
    }
    if (canSign && memorandum.memorandumId) {
      const id = memorandum.memorandumId;
      return <SignForm key={id} names={signAs} isBusy={isBusy} onSign={(name) => act(() => signMemorandum(transactionId, id, name), null)} />;
    }
    const [title, hint] = headline(memorandum);
    return (
      <>
        <h3 className={HEADING}>{title}</h3>
        <p>{hint}</p>
        {stage !== 'issued' && !memorandum.isExchanged && <Progress memorandum={memorandum} />}
        {isWaitingOnOther && <button type="button" disabled={isBusy} className={PRIMARY} onClick={remind}>{isBusy ? 'Working…' : 'Remind them'}</button>}
      </>
    );
  })();

  const isForm = panel === 'details' || panel === 'send' || panel === 'price';
  return (
    <section ref={card} tabIndex={-1} aria-label="Memorandum of sale" className={CARD}>
      {body}
      {notice && <p role="status" className="font-medium">{notice}</p>}
      {action.error && <p role="alert" className={PROBLEM}>{action.error.message}</p>}
      {hasNewTerms && !isForm && <p role="status" className="font-medium">{NEW_TERMS} {canSend ? 'Send a new version so you can both sign the right details.' : 'The seller needs to send a new version.'}</p>}
      {!isForm && (
        <div className="flex flex-wrap gap-x-4">
          {!isOnItsPage && content && <Link to={`/transaction/${encodeURIComponent(transactionId)}/memorandum`} className={LINK}>Open the memorandum</Link>}
          {isBuyer && myDetails?.fullName && !memorandum.isExchanged && <button type="button" className={LINK} onClick={() => show('details')}>Change my details</button>}
          {canSend && stage === 'issued' && <button type="button" className={LINK} onClick={() => show('send')}>Change what’s on it</button>}
          {canSend && stage === 'issued' && <button type="button" className={LINK} onClick={() => show('price')}>The price has changed</button>}
        </div>
      )}
    </section>
  );
}

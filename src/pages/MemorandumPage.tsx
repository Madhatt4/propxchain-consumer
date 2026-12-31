// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import UserPageFrame from '@/components/navigation/UserPageFrame';
import { MemorandumCard } from '@/components/transaction/memorandum/MemorandumCard';
import { MemorandumPaper } from '@/components/transaction/memorandum/MemorandumPaper';
import { LINK } from '@/components/transaction/memorandum/memorandumStyles';
import { factsOf } from '@/components/transaction/memorandum/propertyFacts';
import { useMemorandum } from '@/hooks/useMemorandum';
import type { DealMemorandum } from '@/services/memorandum.service';
import type { PropertyListing } from '@/types/listing.types';
import { syncListingFromChain } from '@/utils/rightmoveStorage';

function withFacts(memorandum: DealMemorandum, listing: PropertyListing | null): DealMemorandum {
  const { content, stage } = memorandum;
  if (!content || stage === 'issued') return memorandum;
  const { tenure, leaseYears, epc } = factsOf(listing);
  return { ...memorandum, content: { ...content, property: { ...content.property, tenure, leaseYears: tenure === 'freehold' ? null : leaseYears, epc } } };
}

export default function MemorandumPage(): JSX.Element {
  const { id = '' } = useParams<{ id: string }>();
  const [listing, setListing] = useState<PropertyListing | null | undefined>(undefined);
  const memorandum = useMemorandum(id);
  useEffect(() => {
    let active = true;
    const settle = (found: PropertyListing | null): void => { if (active) setListing(found); };
    void syncListingFromChain(id).then((found) => settle(found ?? null), () => settle(null));
    return () => { active = false; };
  }, [id]);
  const isLoading = memorandum.isPending || listing === undefined;
  return (
    <UserPageFrame title="Memorandum of sale" className="">
      <div className="mx-auto max-w-6xl px-4 py-6 print:p-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link to={`/transaction/${encodeURIComponent(id)}/flow`} className={LINK}>Back to the deal</Link>
          {memorandum.data?.content && <button type="button" className={LINK} onClick={() => window.print()}>Print or save as PDF</button>}
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] print:block">
          <div className="min-w-0">
            {isLoading && <p role="status">Loading the memorandum…</p>}
            {!isLoading && memorandum.data && <MemorandumPaper memorandum={withFacts(memorandum.data, listing)} />}
          </div>
          {!isLoading && <MemorandumCard transactionId={id} facts={factsOf(listing)} isOnItsPage />}
        </div>
      </div>
    </UserPageFrame>
  );
}

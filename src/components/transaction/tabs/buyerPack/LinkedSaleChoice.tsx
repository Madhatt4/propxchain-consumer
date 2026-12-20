// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { Link } from 'react-router-dom';

import { dealPagePath, type MoveDeal } from '@/lib/moveLinks';

import type { SaleChoicesState } from '@/hooks/useSaleChoices';

export const NO_SALE_CHOSEN = '';

const NOTE = 'text-xs text-muted-foreground';
const addressOf = (deal: MoveDeal): string => deal.propertyAddress || 'a property with no address yet';

interface LinkedSaleChoiceProps {
  purchaseId: string;
  sales: SaleChoicesState;
  chosenSaleId: string;
  onChoose: (saleId: string) => void;
}

export function LinkedSaleChoice({ purchaseId, sales, chosenSaleId, onChoose }: LinkedSaleChoiceProps): JSX.Element | null {
  if (sales.kind === 'idle') return null;
  if (sales.kind === 'loading') return <p className={NOTE}>Looking for your sale…</p>;
  if (sales.kind === 'error') {
    return <p className={NOTE}>We could not load your sales just now. You can still save your declaration.</p>;
  }
  const { linkedSale, candidates } = sales.choices;
  if (linkedSale) {
    return (
      <p className="text-sm">
        Linked to your sale of <strong>{addressOf(linkedSale)}</strong>.{' '}
        <Link to={dealPagePath(linkedSale)} className="underline">Open the sale</Link>
      </p>
    );
  }
  if (candidates.length === 0) {
    return (
      <p className={NOTE}>
        Your sale is not on PropXchain yet. Save your declaration now. Once the sale is here you can link it from your Dashboard.
      </p>
    );
  }
  const name = `linked-sale-${purchaseId}`;
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">Which sale is paying for this purchase?</legend>
      {candidates.map((sale) => (
        <label key={String(sale.id)} className="flex items-center gap-1.5">
          <input type="radio" name={name} checked={chosenSaleId === String(sale.id)} onChange={() => onChoose(String(sale.id))} />{' '}
          {addressOf(sale)}
        </label>
      ))}
      <label className="flex items-center gap-1.5">
        <input type="radio" name={name} checked={chosenSaleId === NO_SALE_CHOSEN} onChange={() => onChoose(NO_SALE_CHOSEN)} />{' '}
        None of these
      </label>
      <p className={NOTE}>
        Saving links the two as one move. It is recorded on both audit trails and you can undo it from your Dashboard.
      </p>
    </fieldset>
  );
}

// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useState } from 'react';
import { Link2 } from 'lucide-react';

import { dismissMoveLink, readDismissedMoveLinks } from '@/lib/moveLinkDismissals';
import { linkedPairs, pairKey, suggestedPair, type MoveDeal, type MovePair } from '@/lib/moveLinks';
import { linkSaleToPurchase, unlinkSale } from '@/services/moveLink.service';

import type { ReactElement } from 'react';

const PANEL = 'flex flex-col gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4';
const PRIMARY =
  'inline-flex min-h-11 items-center rounded-full border-none bg-[#0D9488] px-4 text-sm font-semibold text-white transition-colors duration-200 ease-out hover:bg-[#0F766E] disabled:opacity-60';
const QUIET =
  'inline-flex min-h-11 items-center rounded-full border border-[var(--border-color)] bg-transparent px-4 text-sm font-medium text-[var(--text-secondary)] transition-colors duration-200 ease-out hover:text-[var(--text-main)] disabled:opacity-60';

const addressOf = (deal: MoveDeal): string => deal.propertyAddress || 'this property';

interface MoveLinkPanelProps<T extends MoveDeal> {
  deals: readonly T[];
  principalId: string | null | undefined;
  onChanged: () => void | Promise<void>;
  onOpen: (deal: T) => void;
}

interface PairRowProps<T extends MoveDeal> {
  pair: MovePair<T>;
  isBusy: boolean;
  onOpen: (deal: T) => void;
  onUnlink: () => void;
}

function LinkedPairRow<T extends MoveDeal>({ pair, isBusy, onOpen, onUnlink }: PairRowProps<T>): ReactElement {
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <section aria-label="Linked move" className={PANEL}>
      <p className="m-0 flex items-start gap-2 text-sm text-[var(--text-main)]">
        <Link2 size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-teal-600" aria-hidden />
        <span>
          One move: you are selling <strong>{addressOf(pair.sale)}</strong> to buy <strong>{addressOf(pair.purchase)}</strong>.
        </span>
      </p>
      {isConfirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[var(--text-secondary)]">Unlink these two? This is recorded on both audit trails.</span>
          <button type="button" className={PRIMARY} disabled={isBusy} onClick={onUnlink}>Yes, unlink</button>
          <button type="button" className={QUIET} disabled={isBusy} onClick={() => setIsConfirming(false)}>Keep them linked</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={PRIMARY} onClick={() => onOpen(pair.sale)}>Open the sale</button>
          <button type="button" className={PRIMARY} onClick={() => onOpen(pair.purchase)}>Open the purchase</button>
          <button type="button" className={QUIET} onClick={() => setIsConfirming(true)}>Unlink</button>
        </div>
      )}
    </section>
  );
}

export function MoveLinkPanel<T extends MoveDeal>({ deals, principalId, onChanged, onOpen }: MoveLinkPanelProps<T>): ReactElement | null {
  const [dismissed, setDismissed] = useState(readDismissedMoveLinks);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pairs = linkedPairs(deals, principalId);
  const suggestion = suggestedPair(deals, principalId, dismissed);

  const run = async (action: () => Promise<void>): Promise<void> => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'That did not work. Please try again.');
    } finally {
      setIsBusy(false);
    }
  };

  if (pairs.length === 0 && !suggestion) return null;

  return (
    <div className="flex flex-col gap-3">
      {pairs.map((pair) => (
        <LinkedPairRow
          key={pairKey(pair)}
          pair={pair}
          isBusy={isBusy}
          onOpen={onOpen}
          onUnlink={() => void run(() => unlinkSale(String(pair.sale.id)))}
        />
      ))}
      {suggestion && (
        <section aria-label="Link your sale and purchase" className={PANEL}>
          <h2 className="m-0 text-base font-semibold text-[var(--text-main)]">Is this one move?</h2>
          <p className="m-0 text-sm text-[var(--text-secondary)]">
            Are you selling <strong>{addressOf(suggestion.sale)}</strong> to buy <strong>{addressOf(suggestion.purchase)}</strong>?
            Linking marks the two as one move. It is recorded on both audit trails and you can undo it.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={PRIMARY}
              disabled={isBusy}
              onClick={() => void run(() => linkSaleToPurchase(String(suggestion.sale.id), String(suggestion.purchase.id)))}
            >
              {isBusy ? 'Linking…' : 'Yes, link them'}
            </button>
            <button type="button" className={QUIET} disabled={isBusy} onClick={() => setDismissed(dismissMoveLink(pairKey(suggestion)))}>
              No, they are separate
            </button>
          </div>
        </section>
      )}
      {error && <p role="alert" className="m-0 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

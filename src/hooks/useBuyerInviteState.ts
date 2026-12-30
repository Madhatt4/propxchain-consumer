// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * The viewer's buyer-invite state for a deal (lib/buyerInvite), read from the
 * chain. A failed read never shows the code: it reports `unavailable`.
 */
import { useDealParties } from '@/hooks/useDealSide';
import { useDirectSale } from '@/hooks/useDirectSale';
import { buyerInviteState, type BuyerInviteState } from '@/lib/buyerInvite';

export type BuyerInviteView = BuyerInviteState | 'acceptOffer' | 'loading' | 'unavailable';

export function useBuyerInviteState(transactionId: string | null | undefined): BuyerInviteView {
  const { parties, principal, isPending, isError } = useDealParties(transactionId);
  const state = parties && principal ? buyerInviteState(parties, principal) : null;
  const sale = useDirectSale(transactionId, state === 'share');
  if (isError) return 'unavailable';
  if (!principal || isPending) return 'loading';
  if (state !== 'share') return state ?? 'unavailable';
  if (sale.isError) return 'unavailable';
  if (sale.isPending) return 'loading';
  if (sale.data.runBy === 'others') return 'share';
  return sale.data.runBy === 'seller' ? 'acceptOffer' : 'unavailable';
}

// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { isBuyerParty, isSellerParty, type RemovableDeal } from './dealRemoval';

export interface MoveDeal extends RemovableDeal {
  id: string | number;
  status?: string;
  propertyAddress?: string;
  linkToTransaction?: string | null;
}

export interface MovePair<T extends MoveDeal> {
  sale: T;
  purchase: T;
}

const OPEN_STATUSES: ReadonlySet<string> = new Set(['active', 'exchanged', 'completion_initiated']);

const idOf = (deal: MoveDeal): string => String(deal.id);
const isOpen = (deal: MoveDeal): boolean => OPEN_STATUSES.has(String(deal.status));

export function pairKey(pair: MovePair<MoveDeal>): string {
  return `${idOf(pair.sale)}>${idOf(pair.purchase)}`;
}

export function linkedPairs<T extends MoveDeal>(deals: readonly T[], principal: string | null | undefined): MovePair<T>[] {
  const byId = new Map(deals.map((deal) => [idOf(deal), deal]));
  return deals.flatMap((sale) => {
    const purchase = sale.linkToTransaction ? byId.get(sale.linkToTransaction) : undefined;
    return purchase && isSellerParty(sale, principal) ? [{ sale, purchase }] : [];
  });
}

export function suggestedPair<T extends MoveDeal>(
  deals: readonly T[],
  principal: string | null | undefined,
  dismissedKeys: ReadonlySet<string>,
): MovePair<T> | null {
  const fundedPurchaseIds = new Set(deals.map((deal) => deal.linkToTransaction).filter(Boolean));
  const sales = deals.filter((deal) => isOpen(deal) && !deal.linkToTransaction && isSellerParty(deal, principal));
  const purchases = deals.filter(
    (deal) => isOpen(deal) && !fundedPurchaseIds.has(idOf(deal)) && isBuyerParty(deal, principal),
  );
  for (const sale of sales) {
    for (const purchase of purchases) {
      const pair = { sale, purchase };
      if (!dismissedKeys.has(pairKey(pair))) return pair;
    }
  }
  return null;
}

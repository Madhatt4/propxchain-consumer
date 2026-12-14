// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { isBuyerParty, isSellerParty, type RemovableDeal } from './dealRemoval';
import { tidyPlotName } from './plotLabel';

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

export function pairAround<T extends MoveDeal>(
  deals: readonly T[],
  principal: string | null | undefined,
  dealId: string,
): MovePair<T> | null {
  return linkedPairs(deals, principal).find((pair) => idOf(pair.sale) === dealId || idOf(pair.purchase) === dealId) ?? null;
}

export interface SaleChoices<T extends MoveDeal> {
  linkedSale: T | null;
  candidates: T[];
}

export function saleChoicesFor<T extends MoveDeal>(
  deals: readonly T[],
  principal: string | null | undefined,
  purchaseId: string,
): SaleChoices<T> {
  const mySales = deals.filter((deal) => idOf(deal) !== purchaseId && isSellerParty(deal, principal));
  return {
    linkedSale: mySales.find((deal) => deal.linkToTransaction === purchaseId) ?? null,
    candidates: mySales.filter((deal) => isOpen(deal) && !deal.linkToTransaction),
  };
}

export const dealPagePath = (deal: MoveDeal): string => `/transaction/${idOf(deal)}/flow`;

export type DealRecord = Record<string, unknown> & { id: string | number };

const textOf = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

function shownAddressOf(value: unknown): string | undefined {
  const address = textOf(value);
  return address === null ? undefined : tidyPlotName(address);
}

function partiesOf(value: unknown): Array<{ principal: string }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((party: unknown) => {
    const principal = textOf((party as { principal?: unknown } | null)?.principal);
    return principal ? [{ principal }] : [];
  });
}

export function toMoveDeal(record: DealRecord): MoveDeal {
  return {
    id: record.id,
    status: textOf(record.status) ?? undefined,
    propertyAddress: shownAddressOf(record.propertyAddress),
    seller: textOf(record.seller),
    buyer: textOf(record.buyer),
    sellers: partiesOf(record.sellers),
    buyers: partiesOf(record.buyers),
    linkToTransaction: textOf(record.linkToTransaction),
  };
}

export function neighbourIdsOf(record: DealRecord): string[] {
  const chained: unknown[] = Array.isArray(record.chainedTransactions) ? record.chainedTransactions : [];
  const ids = [record.linkToTransaction, ...chained].map(textOf);
  return [...new Set(ids)].filter((id): id is string => id !== null && id !== String(record.id));
}

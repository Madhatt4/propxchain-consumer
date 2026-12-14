// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { wrapWriteCall } from './canisterRateLimiter';
import { icpService, type TransactionSummary } from './icp.service';

import {
  neighbourIdsOf,
  pairAround,
  saleChoicesFor,
  toMoveDeal,
  type DealRecord,
  type MoveDeal,
  type MovePair,
  type SaleChoices,
} from '@/lib/moveLinks';

type DealActor = NonNullable<typeof icpService.transactionManager>;
type LinkResult = { ok: null } | { err: string };

const DEALS_NOT_LOADED = 'Your deals could not be loaded, so your sales cannot be listed.';
const UNAVAILABLE = 'Linking is not available right now. Please try again shortly.';

async function writeToDeal(call: (actor: DealActor) => Promise<LinkResult>): Promise<void> {
  await icpService.ensureActors();
  const actor = icpService.transactionManager;
  if (!actor) throw new Error(UNAVAILABLE);
  const result = await wrapWriteCall<LinkResult>(() => call(actor));
  if ('err' in result) throw new Error(result.err);
}

export function linkSaleToPurchase(saleId: string, purchaseId: string): Promise<void> {
  return writeToDeal((actor) => actor.linkTransactionToChain(saleId, purchaseId));
}

export function unlinkSale(saleId: string): Promise<void> {
  return writeToDeal((actor) => actor.unlinkTransactionFromChain(saleId));
}

export async function loadSaleChoices(purchaseId: string, principalId: string | null): Promise<SaleChoices<MoveDeal>> {
  const deals: DealRecord[] = await icpService.getMyTransactions();
  const isListComplete = deals.some((deal) => String(deal.id) === purchaseId);
  if (!isListComplete) throw new Error(DEALS_NOT_LOADED);
  return saleChoicesFor(deals.map(toMoveDeal), principalId, purchaseId);
}

export async function loadLinkedMove(dealId: string, principalId: string | null): Promise<MovePair<MoveDeal> | null> {
  if (!principalId) return null;
  const current = await icpService.getTransactionSummary(dealId);
  if (!current) return null;
  const neighbours = await Promise.all(
    neighbourIdsOf(current).map((id) => icpService.getTransactionSummary(id).catch(() => null)),
  );
  const readable = neighbours.filter((deal): deal is TransactionSummary => deal !== null);
  return pairAround([current, ...readable].map(toMoveDeal), principalId, dealId);
}

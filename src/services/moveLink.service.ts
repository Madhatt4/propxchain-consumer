// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { icpService } from './icp.service';

type CandidResult = { ok: null } | { err: string };
type DealActor = Partial<Record<string, (...params: string[]) => Promise<CandidResult>>>;

const UNAVAILABLE = 'Linking is not available right now. Please try again shortly.';

async function callDealCanister(method: string, args: string[]): Promise<void> {
  await icpService.ensureActors();
  const actor = icpService.transactionManager as unknown as DealActor | null;
  const call = actor?.[method];
  if (!actor || typeof call !== 'function') throw new Error(UNAVAILABLE);
  const result = await call.apply(actor, args);
  if ('err' in result) throw new Error(result.err);
}

export function linkSaleToPurchase(saleId: string, purchaseId: string): Promise<void> {
  return callDealCanister('linkTransactionToChain', [saleId, purchaseId]);
}

export function unlinkSale(saleId: string): Promise<void> {
  return callDealCanister('unlinkTransactionFromChain', [saleId]);
}

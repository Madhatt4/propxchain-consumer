// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { wrapWriteCall } from './canisterRateLimiter';
import { icpService } from './icp.service';

type DealActor = NonNullable<typeof icpService.transactionManager>;
type LinkResult = { ok: null } | { err: string };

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

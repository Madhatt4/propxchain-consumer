// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { refreshLinkedMoves } from '@/hooks/useLinkedMove';
import { linkSaleToPurchase } from '@/services/moveLink.service';

import { NO_SALE_CHOSEN } from './LinkedSaleChoice';

import type { SaleChoicesState } from '@/hooks/useSaleChoices';

export type LinkedSaleId = string | null | undefined;

export async function linkChosenSale(sales: SaleChoicesState, chosenSaleId: string, purchaseId: string): Promise<LinkedSaleId> {
  if (sales.kind !== 'ready') return undefined;
  const { linkedSale, candidates } = sales.choices;
  if (linkedSale) return String(linkedSale.id);
  const isOffered = candidates.some((sale) => String(sale.id) === chosenSaleId);
  if (chosenSaleId === NO_SALE_CHOSEN || !isOffered) return null;
  await linkSaleToPurchase(chosenSaleId, purchaseId);
  await refreshLinkedMoves();
  return chosenSaleId;
}

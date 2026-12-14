// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it, vi } from 'vitest';

const actor = vi.hoisted(() => ({
  current: null as Record<string, ReturnType<typeof vi.fn>> | null,
  ensureActors: vi.fn().mockResolvedValue(undefined),
  getTransactionSummary: vi.fn(),
  getMyTransactions: vi.fn(),
}));

vi.mock('../canisterRateLimiter', () => ({
  wrapWriteCall: <T,>(fn: () => Promise<T>): Promise<T> => fn(),
}));

vi.mock('../icp.service', () => ({
  icpService: {
    ensureActors: actor.ensureActors,
    getTransactionSummary: actor.getTransactionSummary,
    getMyTransactions: actor.getMyTransactions,
    get transactionManager() {
      return actor.current;
    },
  },
}));

import { linkSaleToPurchase, loadLinkedMove, loadSaleChoices, unlinkSale } from '../moveLink.service';

describe('moveLink.service', () => {
  beforeEach(() => {
    actor.current = {
      linkTransactionToChain: vi.fn().mockResolvedValue({ ok: null }),
      unlinkTransactionFromChain: vi.fn().mockResolvedValue({ ok: null }),
    };
  });

  it('should link the sale to the purchase, sale first', async () => {
    await linkSaleToPurchase('tx_1', 'tx_2');

    expect(actor.current?.linkTransactionToChain).toHaveBeenCalledWith('tx_1', 'tx_2');
  });

  it('should unlink by the sale id', async () => {
    await unlinkSale('tx_1');

    expect(actor.current?.unlinkTransactionFromChain).toHaveBeenCalledWith('tx_1');
  });

  it('should throw the reason the canister gives', async () => {
    actor.current?.linkTransactionToChain.mockResolvedValue({ err: 'Only the seller of the sale can link it to a purchase' });

    await expect(linkSaleToPurchase('tx_1', 'tx_2')).rejects.toThrow('Only the seller of the sale can link it to a purchase');
  });

  it('should say linking is unavailable when there is no canister client', async () => {
    actor.current = null;

    await expect(linkSaleToPurchase('tx_1', 'tx_2')).rejects.toThrow('Linking is not available right now');
  });
});

describe('loadLinkedMove', () => {
  const ME = 'me-principal';
  const SALE = { id: 'tx_1', seller: ME, buyer: 'them', propertyAddress: '1 Sale Road', linkToTransaction: 'tx_2', chainedTransactions: [] };
  const PURCHASE = { id: 'tx_2', seller: 'them', buyer: ME, propertyAddress: '2 Purchase Lane', linkToTransaction: null, chainedTransactions: ['tx_1', 'tx_9'] };

  const serve = (records: Record<string, unknown>): void => {
    actor.getTransactionSummary.mockReset().mockImplementation((id: string) => {
      if (id === 'tx_9') return Promise.reject(new Error('not yours'));
      return Promise.resolve(records[id] ?? null);
    });
  };

  beforeEach(() => serve({ tx_1: SALE, tx_2: PURCHASE }));

  it('should find the purchase from the sale page', async () => {
    const pair = await loadLinkedMove('tx_1', ME);

    expect(pair?.sale.id).toBe('tx_1');
    expect(pair?.purchase.propertyAddress).toBe('2 Purchase Lane');
  });

  it('should find the sale from the purchase page, skipping linked deals the person cannot read', async () => {
    const pair = await loadLinkedMove('tx_2', ME);

    expect(pair?.sale.propertyAddress).toBe('1 Sale Road');
    expect(pair?.purchase.id).toBe('tx_2');
  });

  it('should find nothing when the other deal cannot be read', async () => {
    serve({ tx_1: SALE });

    expect(await loadLinkedMove('tx_1', ME)).toBeNull();
  });

  it('should find nothing for the seller of the home being bought', async () => {
    expect(await loadLinkedMove('tx_2', 'them')).toBeNull();
  });

  it('should find nothing when the deal itself cannot be read', async () => {
    serve({});

    expect(await loadLinkedMove('tx_1', ME)).toBeNull();
  });

  it('should not ask the canister when nobody is signed in', async () => {
    expect(await loadLinkedMove('tx_1', null)).toBeNull();
    expect(actor.getTransactionSummary).not.toHaveBeenCalled();
  });
});

describe('loadSaleChoices', () => {
  const ME = 'me-principal';
  const PURCHASE = { id: 'tx_2', status: 'active', seller: 'them', buyer: ME, propertyAddress: '2 Purchase Lane' };
  const OPEN_SALE = { id: 'tx_1', status: 'active', seller: ME, buyer: 'them', propertyAddress: '1 Sale Road' };

  it('should offer my open sales for the purchase', async () => {
    actor.getMyTransactions.mockResolvedValue([OPEN_SALE, PURCHASE]);

    const choices = await loadSaleChoices('tx_2', ME);

    expect(choices.linkedSale).toBeNull();
    expect(choices.candidates.map((deal) => deal.propertyAddress)).toEqual(['1 Sale Road']);
  });

  it('should name the sale the canister already links to the purchase', async () => {
    actor.getMyTransactions.mockResolvedValue([{ ...OPEN_SALE, linkToTransaction: 'tx_2' }, PURCHASE]);

    const choices = await loadSaleChoices('tx_2', ME);

    expect(choices.linkedSale?.id).toBe('tx_1');
    expect(choices.candidates).toEqual([]);
  });

  it('should offer nothing when the purchase is my only deal', async () => {
    actor.getMyTransactions.mockResolvedValue([PURCHASE]);

    expect(await loadSaleChoices('tx_2', ME)).toEqual({ linkedSale: null, candidates: [] });
  });

  it('should fail, not report no sales, when the list comes back without the purchase itself', async () => {
    actor.getMyTransactions.mockResolvedValue([]);

    await expect(loadSaleChoices('tx_2', ME)).rejects.toThrow('Your deals could not be loaded');
  });
});

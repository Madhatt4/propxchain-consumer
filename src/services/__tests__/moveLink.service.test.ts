// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it, vi } from 'vitest';

const actor = vi.hoisted(() => ({
  current: null as Record<string, ReturnType<typeof vi.fn>> | null,
  ensureActors: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../icp.service', () => ({
  icpService: {
    ensureActors: actor.ensureActors,
    get transactionManager() {
      return actor.current;
    },
  },
}));

import { linkSaleToPurchase, unlinkSale } from '../moveLink.service';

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

  it('should say linking is unavailable when the canister client has no such method', async () => {
    actor.current = { linkTransactionToChain: vi.fn() };

    await expect(unlinkSale('tx_1')).rejects.toThrow('Linking is not available right now');
  });

  it('should say linking is unavailable when there is no canister client', async () => {
    actor.current = null;

    await expect(linkSaleToPurchase('tx_1', 'tx_2')).rejects.toThrow('Linking is not available right now');
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }));

import { loadSaleActivity } from '../saleActivity.service';

describe('saleActivity.service', () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it('should ask the database for the sale, and return the viewings and offers it is allowed to show', async () => {
    rpc.mockResolvedValue({
      data: {
        outcome: 'ok', agency: 'Hatton Estates',
        viewings: [{ startsAt: '2026-12-01T10:00:00Z', durationMinutes: 30, viewingType: 'accompanied', status: 'done', viewer: 'Jane Smith', feedback: 'Loved the garden', feedbackReleasedAt: '2026-12-01T15:00:00Z' }],
        offers: [{ amount: 310000, receivedAt: '2026-12-02T09:00:00Z', status: 'received', buyer: 'Jane Smith', funding: 'cash', position: 'nothing_to_sell' }],
      },
      error: null,
    });
    const activity = await loadSaleActivity('tx_1');
    expect(rpc).toHaveBeenCalledWith('estate_agent_seller_view', { p_transaction_id: 'tx_1' });
    expect(activity).toEqual({
      outcome: 'ok', agency: 'Hatton Estates',
      viewings: [{ startsAt: '2026-12-01T10:00:00Z', durationMinutes: 30, viewingType: 'accompanied', status: 'done', viewer: 'Jane Smith', feedback: 'Loved the garden', feedbackReleasedAt: '2026-12-01T15:00:00Z' }],
      offers: [{ amount: 310000, receivedAt: '2026-12-02T09:00:00Z', status: 'received', buyer: 'Jane Smith', funding: 'cash', position: 'nothing_to_sell' }],
    });
  });

  it('should pass on that the sale has no estate agent, or that the viewer is not on the seller side', async () => {
    rpc.mockResolvedValue({ data: { outcome: 'no_agent' }, error: null });
    expect(await loadSaleActivity('tx_1')).toEqual({ outcome: 'no_agent' });
    rpc.mockResolvedValue({ data: { outcome: 'forbidden' }, error: null });
    expect(await loadSaleActivity('tx_1')).toEqual({ outcome: 'forbidden' });
  });

  it('should treat a missing list as empty and a number sent as text as a number', async () => {
    rpc.mockResolvedValue({ data: { outcome: 'ok', agency: null, viewings: null, offers: [{ amount: '310000', receivedAt: 'x', status: 'received', buyer: null, funding: null, position: null }] }, error: null });
    const activity = await loadSaleActivity('tx_1');
    expect(activity).toEqual({ outcome: 'ok', agency: '', viewings: [], offers: [{ amount: 310000, receivedAt: 'x', status: 'received', buyer: null, funding: null, position: null }] });
  });

  it('should fail in plain words when the database cannot be reached or answers nonsense', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(loadSaleActivity('tx_1')).rejects.toThrow('Viewings and offers could not be loaded. Try again.');
    rpc.mockResolvedValue({ data: { outcome: 'ok', agency: 'A', viewings: [], offers: [{ amount: 'lots', receivedAt: 'x', status: 'received', buyer: null, funding: null, position: null }] }, error: null });
    await expect(loadSaleActivity('tx_1')).rejects.toThrow('Viewings and offers could not be loaded. Try again.');
    rpc.mockResolvedValue({ data: { outcome: 'surprise' }, error: null });
    await expect(loadSaleActivity('tx_1')).rejects.toThrow('Viewings and offers could not be loaded. Try again.');
  });
});

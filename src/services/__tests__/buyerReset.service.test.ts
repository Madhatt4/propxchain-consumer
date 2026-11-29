// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke } } }));

import { resetBuyer } from '../buyerReset.service';

function refusal(code: string): { data: null; error: { message: string; context: { json: () => Promise<{ error: string }> } } } {
  return { data: null, error: { message: 'non-2xx', context: { json: () => Promise.resolve({ error: code }) } } };
}

describe('buyerReset.service', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it('should ask the server to remove the buyer from a sale', async () => {
    invoke.mockResolvedValue({ data: { ok: true, released: true }, error: null });
    expect(await resetBuyer(' tx_1 ')).toEqual({ ok: true, isPending: false });
    expect(invoke).toHaveBeenCalledWith('estate-agent-sale', { body: { action: 'release_buyer', transactionId: 'tx_1' } });
  });

  it('should say when the fall-through is recorded but the buyer is not removed yet', async () => {
    invoke.mockResolvedValue({ data: { ok: true, status: 'fallen_through', released: false }, error: null });
    expect(await resetBuyer('tx_1')).toEqual({ ok: true, isPending: true });
  });

  it('should explain each refusal in plain words', async () => {
    invoke.mockResolvedValue(refusal('forbidden'));
    expect(await resetBuyer('tx_1')).toEqual({ ok: false, message: 'Your account is not on the PropXchain admin list.' });
    invoke.mockResolvedValue(refusal('no_buyer'));
    expect(await resetBuyer('tx_1')).toEqual({ ok: false, message: 'No buyer has joined this sale, so there is nobody to remove.' });
    invoke.mockResolvedValue(refusal('too_late'));
    expect(await resetBuyer('tx_1')).toEqual({ ok: false, message: 'This sale has exchanged. The buyer can no longer be removed.' });
    invoke.mockResolvedValue(refusal('not_found'));
    expect(await resetBuyer('tx_1')).toEqual({ ok: false, message: 'No sale was found with that ID.' });
    invoke.mockResolvedValue(refusal('busy'));
    expect(await resetBuyer('tx_1')).toEqual({ ok: false, message: 'The sale is busy on PropXchain just now, so nothing was changed. Try again in a minute.' });
    invoke.mockRejectedValue(new Error('offline'));
    expect(await resetBuyer('tx_1')).toEqual({ ok: false, message: 'The buyer could not be removed. Try again.' });
  });
});

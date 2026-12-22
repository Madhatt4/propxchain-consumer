// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Principal } from '@propxchain/core-client';

const h = vi.hoisted(() => ({ invoke: vi.fn(), fetchAllTransactions: vi.fn(), listAdmins: vi.fn(), remove: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: h.invoke } } }));
vi.mock('../icp.service', () => ({
  icpService: {
    requireTransactionManager: async () => ({ fetchAllTransactions: h.fetchAllTransactions }),
    requireUserManagement: async () => ({ listAdmins: h.listAdmins, deleteUserByPrincipal: h.remove }),
    userManagementCsrfToken: async () => 'token',
  },
}));

import { eraseUser, mentionsPrincipal, previewErasure } from '../userErasure.service';

const ANN = 'aaaaa-aa';
const BOB = '2vxsx-fae';
const remote = (blockers: unknown[] = []): unknown => ({ data: { plan: { blockers, hits: [], files: 0 }, principals: [ANN], confirmWith: 'ann@example.com' }, error: null });

describe('user erasure', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.invoke.mockResolvedValue(remote());
    h.fetchAllTransactions.mockResolvedValue({ ok: [] });
    h.listAdmins.mockResolvedValue([{ principal: Principal.fromText(BOB) }]);
    h.remove.mockResolvedValue(true);
  });

  it('should find a principal however deep a deal holds it', () => {
    expect(mentionsPrincipal({ parties: [[{ principal: Principal.fromText(ANN) }]] }, new Set([ANN]))).toBe(true);
    expect(mentionsPrincipal({ seller: Principal.fromText(BOB), n: 1n, bytes: new Uint8Array(3) }, new Set([ANN]))).toBe(false);
  });

  it('should block someone in a deal that only the chain knows about', async () => {
    h.fetchAllTransactions.mockResolvedValue({ ok: [{ id: 'tx_7', seller: Principal.fromText(ANN) }] });
    expect((await previewErasure(ANN, BOB)).blockers).toEqual([{ code: 'in_deal', items: ['tx_7'] }]);
  });

  it('should block admins and your own account', async () => {
    h.listAdmins.mockResolvedValue([{ principal: Principal.fromText(ANN) }]);
    expect((await previewErasure(ANN, ANN)).blockers.map((b) => b.code)).toEqual(['admin', 'self']);
  });

  it('should delete nothing when the deals cannot be read', async () => {
    h.fetchAllTransactions.mockRejectedValue(new Error('offline'));
    await expect(eraseUser(ANN, BOB, 'ann@example.com')).rejects.toThrow('offline');
    expect(h.remove).not.toHaveBeenCalled();
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });

  it('should delete nothing when the chain refuses to show the deals', async () => {
    h.fetchAllTransactions.mockResolvedValue({ err: 'admin_only' });
    await expect(eraseUser(ANN, BOB, 'ann@example.com')).rejects.toMatchObject({ code: 'deals_unreadable' });
    expect(h.remove).not.toHaveBeenCalled();
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });

  it('should delete nothing when the chain refuses to show the admins', async () => {
    h.listAdmins.mockResolvedValue([]);
    await expect(eraseUser(ANN, BOB, 'ann@example.com')).rejects.toMatchObject({ code: 'admins_unreadable' });
    expect(h.remove).not.toHaveBeenCalled();
  });

  it('should remove the chain profile first, then everything else', async () => {
    await eraseUser(ANN, BOB, ' Ann@example.com ');
    expect(h.remove).toHaveBeenCalledWith(expect.anything(), 'token');
    expect(h.invoke).toHaveBeenLastCalledWith('admin-erase-user', { body: { action: 'erase', principal: ANN, confirm: ' Ann@example.com ' } });
    expect(h.remove.mock.invocationCallOrder[0]).toBeLessThan(h.invoke.mock.invocationCallOrder[1]);
  });

  it('should stop before anything off chain when the canister refuses', async () => {
    h.remove.mockResolvedValue(false);
    await expect(eraseUser(ANN, BOB, 'ann@example.com')).rejects.toMatchObject({ code: 'canister_refused', stage: 'on-chain' });
    expect(h.invoke).toHaveBeenCalledTimes(1);
  });
});

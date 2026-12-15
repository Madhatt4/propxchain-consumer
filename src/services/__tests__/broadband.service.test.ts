// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('../../lib/supabase', () => ({ supabase: { functions: { invoke } } }));

import { lookupBroadband } from '../broadband.service';

const HOME = { postcode: 'SG19 1AA', address: '1 High Street, Sandy' };

describe('lookupBroadband', () => {
  beforeEach(() => { invoke.mockReset(); });

  it('should send the postcode and address and return the speeds', async () => {
    invoke.mockResolvedValue({ data: { maxDownMbps: 80, maxUpMbps: 20 }, error: null });
    expect(await lookupBroadband(HOME)).toEqual({ maxDownMbps: 80, maxUpMbps: 20 });
    expect(invoke).toHaveBeenCalledWith('broadband-lookup', { body: HOME });
  });

  it('should say no match when Ofcom has no answer for the home', async () => {
    invoke.mockResolvedValue({ data: null, error: null });
    expect(await lookupBroadband(HOME)).toBe('no-match');
  });

  it('should say unavailable when the function reports an error', async () => {
    invoke.mockResolvedValue({ data: null, error: new Error('502') });
    expect(await lookupBroadband(HOME)).toBe('unavailable');
  });

  it('should say unavailable when the call throws', async () => {
    invoke.mockRejectedValue(new Error('offline'));
    expect(await lookupBroadband(HOME)).toBe('unavailable');
  });

  it('should say unavailable for an answer in the wrong shape', async () => {
    for (const data of [{ maxDownMbps: '80' }, { maxDownMbps: -1, maxUpMbps: 20 }, { maxDownMbps: 80, maxUpMbps: 0 }]) {
      invoke.mockResolvedValue({ data, error: null });
      expect(await lookupBroadband(HOME)).toBe('unavailable');
    }
  });
});

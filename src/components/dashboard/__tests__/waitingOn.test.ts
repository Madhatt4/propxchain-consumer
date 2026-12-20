// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, expect, it } from 'vitest';

import { waitingOnOthers, WAITING_SHOWN } from '../waitingOn';

import type { DealStall } from '@/services/stall.service';

const stall = (owner: DealStall['owner'], days: number, signal = owner): DealStall => ({
  signal,
  owner,
  since: '2026-12-01T00:00:00Z',
  days,
  label: 'thing',
  detail: {},
});

describe('waitingOnOthers', () => {
  it('should leave out stalls owed by the viewer side, including their conveyancer', () => {
    const result = waitingOnOthers([stall('seller', 9), stall('seller_conveyancer', 8), stall('buyer', 2)], 'seller');

    expect(result.shown.map((s) => s.owner)).toEqual(['buyer']);
  });

  it('should keep the estate agent, lender and provider as other people', () => {
    const result = waitingOnOthers([stall('estate_agent', 1), stall('lender', 2), stall('provider', 3)], 'buyer');

    expect(result.shown.map((s) => s.owner)).toEqual(['provider', 'lender', 'estate_agent']);
  });

  it('should leave out a stall with no owner', () => {
    expect(waitingOnOthers([stall('none', 30)], 'seller').shown).toEqual([]);
  });

  it('should show the longest waits first and count the rest', () => {
    const stalls = ['buyer', 'buyer_conveyancer', 'estate_agent', 'lender', 'provider'].map((o, i) =>
      stall(o as DealStall['owner'], i + 1),
    );
    const result = waitingOnOthers(stalls, 'seller');

    expect(result.shown).toHaveLength(WAITING_SHOWN);
    expect(result.shown[0].days).toBe(5);
    expect(result.hidden).toBe(2);
  });
});

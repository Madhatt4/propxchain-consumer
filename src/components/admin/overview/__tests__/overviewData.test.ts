// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect } from 'vitest';
import { attentionItems, bucketByPeriod, dealsByStage, type AttentionInput } from '../overviewData';

const NOW = new Date(2026, 11, 21, 12).getTime();
const DAY = 86_400_000;

const CLEAR: AttentionInput = {
  readings: [{ name: 'user_management', canisterId: 'a', balanceT: 4 }],
  cycleHealth: [],
  openTickets: [],
  unprocessedEmails: 0,
  agenciesAwaiting: 0,
  credential: { status: 'active', lastChecked: null },
  requisitions: 0,
  expiringSearches: 0,
  budget: null,
  failedVerifications: 0,
};

describe('bucketByPeriod', () => {
  it('should put today in the last bar and ignore bad, future and too-old dates', () => {
    const bars = bucketByPeriod([NOW, NOW - DAY, Number.NaN, NOW + 5 * DAY, NOW - 90 * DAY], { now: NOW, periods: 30, daysPerPeriod: 1, noun: 'event' });
    expect(bars).toHaveLength(30);
    expect(bars[29].value).toBe(1);
    expect(bars[28].value).toBe(1);
    expect(bars.reduce((sum, bar) => sum + bar.value, 0)).toBe(2);
    expect(bars[29].detail).toBe('21 Dec: 1 event');
  });

  it('should group by week', () => {
    const bars = bucketByPeriod([NOW, NOW - 6 * DAY, NOW - 7 * DAY], { now: NOW, periods: 12, daysPerPeriod: 7, noun: 'sign-up' });
    expect(bars[11].value).toBe(2);
    expect(bars[10].value).toBe(1);
  });
});

describe('dealsByStage', () => {
  it('should count every stage in order, including empty ones', () => {
    expect(dealsByStage(['active', 'active', 'exchanged']).map((bar) => bar.value)).toEqual([2, 1, 0, 0, 0]);
  });
});

describe('attentionItems', () => {
  it('should be empty when nothing is wrong', () => {
    expect(attentionItems(CLEAR)).toEqual([]);
  });

  it('should not treat unreadable sources as problems', () => {
    expect(attentionItems({ ...CLEAR, openTickets: null, agenciesAwaiting: null, credential: null, readings: [{ name: 'x', canisterId: 'x', balanceT: null }] })).toEqual([]);
  });

  it('should list urgent items first and flag a short runway even on a healthy balance', () => {
    const items = attentionItems({
      ...CLEAR,
      unprocessedEmails: 2,
      openTickets: [{ blocks_transaction: true }],
      cycleHealth: [{ canisterName: 'user_management', canisterId: 'a', currentBalanceT: 4, burnRatePerDay: 1, daysLeft: 4.2, thresholdT: 0.5, status: 'red', history: [] }],
    });
    expect(items.map((item) => item.severity)).toEqual(['critical', 'critical', 'warning']);
    expect(items[0]).toMatchObject({ title: 'User Management needs a top-up', detail: '4.00T cycles, about 4 days left' });
    expect(items[1].detail).toBe('1 holding up a transaction');
  });
});

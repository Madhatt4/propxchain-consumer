// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { changesSince, readSnapshot, snapshotKey, snapshotOf, writeSnapshot, type MoveSnapshot } from '../moveSnapshot';

import type { DealStage, DealStall } from '@/services/stall.service';

const stall = (signal: string, owner: DealStall['owner'], label: string): DealStall => ({
  signal,
  owner,
  since: '2026-12-01T00:00:00Z',
  days: 5,
  label,
  detail: {},
});

const stage = (name: string): DealStage => ({ stage: name, enteredAt: '2026-12-01T00:00:00Z', days: 1, benchmarkDays: 14, sampleN: 10 });

const NOW = 1_000;

describe('changesSince', () => {
  it('should report a stage change, a new stall and a cleared stall', () => {
    const previous = snapshotOf([stall('a', 'buyer', 'old thing')], stage('enquiries'), 1);
    const current = snapshotOf([stall('b', 'estate_agent', 'new thing')], stage('contract'), NOW);

    const changes = changesSince(previous, current, 'seller');

    expect(changes).toHaveLength(3);
    expect(changes[0]).toMatch(/^The deal moved to /);
    expect(changes).toContain('New: Waiting on the estate agent: new thing');
    expect(changes).toContain('Cleared: old thing');
  });

  it('should say Waiting on you for a new stall owed by the viewer', () => {
    const previous = snapshotOf([], stage('enquiries'), 1);
    const current = snapshotOf([stall('a', 'seller', 'sign the form')], stage('enquiries'), NOW);

    expect(changesSince(previous, current, 'seller')).toEqual(['New: Waiting on you: sign the form']);
  });

  it('should report nothing when nothing changed', () => {
    const snap = snapshotOf([stall('a', 'buyer', 'x')], stage('enquiries'), NOW);

    expect(changesSince(snap, snap, 'seller')).toEqual([]);
  });

  it('should not claim a stage change when either side has no stage', () => {
    const previous = snapshotOf([], null, 1);
    const current = snapshotOf([], stage('contract'), NOW);

    expect(changesSince(previous, current, 'seller')).toEqual([]);
  });

  it('should cap the list at five changes', () => {
    const many = Array.from({ length: 8 }, (_, i) => stall(`s${i}`, 'buyer', `thing ${i}`));

    expect(changesSince(snapshotOf([], null, 1), snapshotOf(many, null, NOW), 'seller')).toHaveLength(5);
  });
});

describe('snapshot storage', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should round-trip a snapshot under a per-principal, per-move key', () => {
    const snap: MoveSnapshot = snapshotOf([stall('a', 'buyer', 'x')], stage('enquiries'), NOW);
    const key = snapshotKey('p1', 'tx-1');
    writeSnapshot(key, snap);

    expect(readSnapshot(key)).toEqual(snap);
    expect(readSnapshot(snapshotKey('p2', 'tx-1'))).toBeNull();
  });

  it('should ignore stored data that is not a snapshot', () => {
    store.set('k', '{"nope":1}');

    expect(readSnapshot('k')).toBeNull();
  });

  it('should ignore a snapshot whose stall entries are malformed', () => {
    store.set('k', JSON.stringify({ at: 1, stage: null, stalls: [null] }));
    expect(readSnapshot('k')).toBeNull();

    store.set('k', JSON.stringify({ at: 1, stage: null, stalls: [{ key: 'a', owner: 'martian', label: 'x' }] }));
    expect(readSnapshot('k')).toBeNull();

    store.set('k', JSON.stringify({ at: 1, stage: 7, stalls: [] }));
    expect(readSnapshot('k')).toBeNull();

    store.set('k', JSON.stringify({ at: 1, stage: null, stalls: [{ key: 'a', owner: 'constructor', label: 'x' }] }));
    expect(readSnapshot('k')).toBeNull();
  });

  it('should ignore corrupt JSON', () => {
    store.set('k', '{not json');

    expect(readSnapshot('k')).toBeNull();
  });
});

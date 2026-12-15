// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { useListingPublicRecords } from '../useListingPublicRecords';
import type { AgentListingRow } from '@/types/estateAgentListing.types';
import type { PropertyIntelligenceReport } from '@/services/propertyIntelligenceService';

const lookup = vi.hoisted(() => ({
  calls: [] as unknown[][],
  answer: (): Promise<unknown> => Promise.resolve(null),
}));
vi.mock('@/services/propertyIntelligenceService', () => ({
  MAX_GEOMETRY_WKT_LENGTH: 1500,
  getPropertyIntelligence: (...args: unknown[]): Promise<unknown> => {
    lookup.calls.push(args);
    return lookup.answer();
  },
}));

const broadband = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock('@/services/broadband.service', () => ({ lookupBroadband: broadband.lookup }));

function row(patch: Record<string, unknown> = {}, materialInfo: Record<string, unknown> = {}): AgentListingRow {
  return {
    id: 'l1',
    listing: { postcode: 'SG19 1AA', addressLine1: '1 High Street', address: '1 High Street, Sandy', uprn: '100', ...patch },
    material_info: materialInfo,
  } as unknown as AgentListingRow;
}

const zone3 = { floodZone: { zones: [], status: 'zone_3' }, surfaceWater: null, heritage: null, pricePaid: null, coordinateSource: 'os-open-uprn' } as unknown as PropertyIntelligenceReport;

async function check(result: { current: { checkPublicRecords: () => Promise<void> } }): Promise<void> {
  await act(async () => { await result.current.checkPublicRecords(); });
}

async function settleAfterPageCloses(pending: Promise<void>, settle: () => void): Promise<void> {
  vi.stubGlobal('window', undefined);
  try {
    settle();
    await pending;
  } finally {
    vi.unstubAllGlobals();
  }
}

describe('useListingPublicRecords', () => {
  beforeEach(() => {
    lookup.calls = [];
    lookup.answer = () => Promise.resolve(zone3);
    broadband.lookup.mockReset().mockResolvedValue('unavailable');
  });

  it('should start from the values saved from public records last time', () => {
    const { result } = renderHook(() => useListingPublicRecords(row({}, { floodRisk: { value: 'Low', source: 'records' } })));
    expect(result.current.records).toEqual({ floodRisk: 'Low' });
    expect(result.current.status).toBe('idle');
  });

  it('should look up the address with its UPRN and keep what it finds', async () => {
    const { result } = renderHook(() => useListingPublicRecords(row()));
    await check(result);
    expect(lookup.calls).toEqual([['SG19 1AA', '1 High Street', '100']]);
    expect(result.current.records).toEqual({ floodRisk: 'High' });
    expect(result.current.status).toBe('found');
  });

  it('should add the broadband speeds for the same home', async () => {
    broadband.lookup.mockResolvedValue({ maxDownMbps: 1800, maxUpMbps: 220 });
    const { result } = renderHook(() => useListingPublicRecords(row()));
    await check(result);
    expect(broadband.lookup).toHaveBeenCalledWith({ postcode: 'SG19 1AA', address: '1 High Street, Sandy' });
    expect(result.current.records).toEqual({
      floodRisk: 'High',
      broadband: 'Up to 1,800 Mbps download, 220 Mbps upload (Ofcom estimate)',
    });
  });

  it('should say none found without a postcode and not call the records', async () => {
    const { result } = renderHook(() => useListingPublicRecords(row({ postcode: ' ' })));
    await check(result);
    expect(lookup.calls).toEqual([]);
    expect(broadband.lookup).not.toHaveBeenCalled();
    expect(result.current.status).toBe('none');
  });

  it('should keep values saved earlier that a new check could not answer', async () => {
    const { result } = renderHook(() => useListingPublicRecords(row({}, { listedBuilding: { value: 'None', source: 'records' } })));
    await check(result);
    expect(result.current.records).toEqual({ listedBuilding: 'None', floodRisk: 'High' });
  });

  it('should drop an answer that arrives after the agent moved to another listing', async () => {
    let finish: (value: unknown) => void = () => undefined;
    lookup.answer = () => new Promise((resolve) => { finish = resolve; });
    const { result, rerender } = renderHook(({ r }) => useListingPublicRecords(r), { initialProps: { r: row() } });
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.checkPublicRecords(); });
    rerender({ r: { ...row(), id: 'l2' } as AgentListingRow });
    await act(async () => { finish(zone3); await pending; });
    expect(result.current.records).toEqual({});
    expect(result.current.status).toBe('idle');
  });

  it('should forget the old home when the address of the same listing changes', async () => {
    broadband.lookup.mockResolvedValue({ maxDownMbps: 1800, maxUpMbps: 220 });
    const { result, rerender } = renderHook(({ r }) => useListingPublicRecords(r), { initialProps: { r: row() } });
    await check(result);
    expect(result.current.records.broadband).toContain('1,800');
    rerender({ r: row({ address: '3 High Street, Sandy' }) });
    expect(result.current.records).toEqual({});
    broadband.lookup.mockResolvedValue('no-match');
    await check(result);
    expect(result.current.records).toEqual({ floodRisk: 'High' });
  });

  it('should clear a saved speed that Ofcom does not hold for this home, so the correction is saved', async () => {
    lookup.answer = () => Promise.resolve({ ...zone3, floodZone: null });
    broadband.lookup.mockResolvedValue('no-match');
    const { result } = renderHook(() => useListingPublicRecords(row({}, { broadband: { value: 'Up to 1,800 Mbps', source: 'records' } })));
    await check(result);
    expect(result.current.records).toEqual({});
    expect(result.current.status).toBe('found');
  });

  it('should keep a saved speed when Ofcom cannot be reached', async () => {
    const { result } = renderHook(() => useListingPublicRecords(row({}, { broadband: { value: 'Up to 80 Mbps', source: 'records' } })));
    await check(result);
    expect(result.current.records).toEqual({ floodRisk: 'High', broadband: 'Up to 80 Mbps' });
  });

  it('should keep what it holds when only the spacing of the address changes', async () => {
    const { result, rerender } = renderHook(({ r }) => useListingPublicRecords(r), { initialProps: { r: row() } });
    await check(result);
    rerender({ r: row({ address: '1 High Street,  Sandy ' }) });
    expect(result.current.records).toEqual({ floodRisk: 'High' });
  });

  it('should report a failed lookup', async () => {
    lookup.answer = () => Promise.reject(new Error('down'));
    const { result } = renderHook(() => useListingPublicRecords(row()));
    await check(result);
    expect(result.current.status).toBe('failed');
  });

  it('should ignore a lookup that fails after the page closes', async () => {
    let fail: (reason: Error) => void = () => undefined;
    lookup.answer = () => new Promise((_resolve, reject) => { fail = reject; });
    const { result, unmount } = renderHook(() => useListingPublicRecords(row()));
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.checkPublicRecords(); });
    unmount();
    await expect(settleAfterPageCloses(pending, () => fail(new Error('down')))).resolves.toBeUndefined();
  });

  it('should ignore an answer that arrives after the page closes', async () => {
    let finish: (value: unknown) => void = () => undefined;
    lookup.answer = () => new Promise((resolve) => { finish = resolve; });
    const { result, unmount } = renderHook(() => useListingPublicRecords(row()));
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.checkPublicRecords(); });
    unmount();
    await expect(settleAfterPageCloses(pending, () => finish(zone3))).resolves.toBeUndefined();
  });
});

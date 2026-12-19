// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

import { useReportBroadband } from '../useReportBroadband';
import { useAuthStore } from '../../stores/authStore';

const lookupBroadband = vi.hoisted(() => vi.fn());
vi.mock('../../services/broadband.service', () => ({ lookupBroadband }));

const signIn = (isAuthenticated: boolean): void => {
  useAuthStore.setState({ isAuthenticated });
};

describe('useReportBroadband', () => {
  beforeEach(() => {
    lookupBroadband.mockReset();
    signIn(true);
  });

  it('should ask Ofcom for a visitor who is not signed in', async () => {
    signIn(false);
    lookupBroadband.mockResolvedValue({ maxDownMbps: 900, maxUpMbps: 100 });
    const { result } = renderHook(() => useReportBroadband('SG19 1AA', '1 High Street', true));
    await waitFor(() => expect(result.current.broadband).toEqual({ maxDownMbps: 900, maxUpMbps: 100 }));
    expect(lookupBroadband).toHaveBeenCalledWith({ postcode: 'SG19 1AA', address: '1 High Street' });
  });

  it('should stay hidden when the report is not live', () => {
    const { result } = renderHook(() => useReportBroadband('SG19 1AA', '1 High Street', false));
    expect(result.current.broadband).toBeUndefined();
    expect(lookupBroadband).not.toHaveBeenCalled();
  });

  it('should treat a missing address line as no match without calling Ofcom', () => {
    const { result } = renderHook(() => useReportBroadband('SG19 1AA', '  ', true));
    expect(result.current.broadband).toBe('no-match');
    expect(lookupBroadband).not.toHaveBeenCalled();
  });

  it('should return the speeds Ofcom gives for the address', async () => {
    lookupBroadband.mockResolvedValue({ maxDownMbps: 1000, maxUpMbps: 220 });
    const { result } = renderHook(() => useReportBroadband('SG19 1AA', '1 High Street', true));
    expect(result.current.broadband).toBe('checking');
    await waitFor(() => expect(result.current.broadband).toEqual({ maxDownMbps: 1000, maxUpMbps: 220 }));
    expect(lookupBroadband).toHaveBeenCalledWith({ postcode: 'SG19 1AA', address: '1 High Street' });
  });

  it('should ignore a late answer for an address that has since changed', async () => {
    let answerFirst: (value: unknown) => void = () => undefined;
    lookupBroadband
      .mockReturnValueOnce(new Promise((resolve) => { answerFirst = resolve; }))
      .mockResolvedValueOnce('no-match');
    const { result, rerender } = renderHook(({ line }) => useReportBroadband('SG19 1AA', line, true), { initialProps: { line: '1 High Street' } });
    rerender({ line: '2 High Street' });
    await waitFor(() => expect(result.current.broadband).toBe('no-match'));
    await act(async () => { answerFirst({ maxDownMbps: 80, maxUpMbps: 20 }); });
    expect(result.current.broadband).toBe('no-match');
  });

  it('should show checking, never the old speed, as soon as the address changes', async () => {
    lookupBroadband.mockResolvedValueOnce({ maxDownMbps: 80, maxUpMbps: 20 }).mockReturnValueOnce(new Promise(() => undefined));
    const { result, rerender } = renderHook(({ line }) => useReportBroadband('SG19 1AA', line, true), { initialProps: { line: '1 High Street' } });
    await waitFor(() => expect(result.current.broadband).toEqual({ maxDownMbps: 80, maxUpMbps: 20 }));
    rerender({ line: '2 High Street' });
    expect(result.current.broadband).toBe('checking');
  });

  it('should ask Ofcom again on retry', async () => {
    lookupBroadband.mockResolvedValueOnce('unavailable').mockResolvedValueOnce({ maxDownMbps: 80, maxUpMbps: null });
    const { result } = renderHook(() => useReportBroadband('SG19 1AA', '1 High Street', true));
    await waitFor(() => expect(result.current.broadband).toBe('unavailable'));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.broadband).toEqual({ maxDownMbps: 80, maxUpMbps: null }));
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactElement, ReactNode } from 'react';

const deps = vi.hoisted(() => ({ loadLinkedMove: vi.fn(), principalId: 'me-principal' as string | null }));
vi.mock('@/services/moveLink.service', () => ({ loadLinkedMove: deps.loadLinkedMove }));
vi.mock('@/stores/authStore', () => ({ usePrincipalId: () => deps.principalId }));

import { queryClient } from '@/lib/queryClient';

import { refreshLinkedMoves, useLinkedMove } from '../useLinkedMove';

const PAIR = { sale: { id: 'tx_1' }, purchase: { id: 'tx_2' } };

function wrapper({ children }: { children: ReactNode }): ReactElement {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useLinkedMove', () => {
  beforeEach(() => {
    deps.principalId = 'me-principal';
    deps.loadLinkedMove.mockReset().mockResolvedValue(PAIR);
  });

  it('should give the linked sale and purchase for the deal being viewed', async () => {
    const { result } = renderHook(() => useLinkedMove('tx_1'), { wrapper });

    await waitFor(() => expect(result.current).toEqual(PAIR));
    expect(deps.loadLinkedMove).toHaveBeenCalledWith('tx_1', 'me-principal');
  });

  it('should look again each time the deal page opens, so a link made since then shows', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } } });
    const shared = ({ children }: { children: ReactNode }): ReactElement => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    deps.loadLinkedMove.mockResolvedValueOnce(null).mockResolvedValueOnce(PAIR);

    const first = renderHook(() => useLinkedMove('tx_1'), { wrapper: shared });
    await waitFor(() => expect(deps.loadLinkedMove).toHaveBeenCalledTimes(1));
    first.unmount();
    const second = renderHook(() => useLinkedMove('tx_1'), { wrapper: shared });

    await waitFor(() => expect(second.result.current).toEqual(PAIR));
    expect(deps.loadLinkedMove).toHaveBeenCalledTimes(2);
  });

  it('should show a link made on the open deal page once linked moves are refreshed', async () => {
    const appWide = ({ children }: { children: ReactNode }): ReactElement => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    deps.loadLinkedMove.mockResolvedValueOnce(null).mockResolvedValueOnce(PAIR);
    const { result } = renderHook(() => useLinkedMove('tx_1'), { wrapper: appWide });
    await waitFor(() => expect(deps.loadLinkedMove).toHaveBeenCalledTimes(1));

    await refreshLinkedMoves();

    await waitFor(() => expect(result.current).toEqual(PAIR));
    queryClient.clear();
  });

  it('should give nothing while loading and when the deal is not linked', async () => {
    deps.loadLinkedMove.mockResolvedValue(null);

    const { result } = renderHook(() => useLinkedMove('tx_1'), { wrapper });

    expect(result.current).toBeNull();
    await waitFor(() => expect(deps.loadLinkedMove).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it('should give nothing when the lookup fails', async () => {
    deps.loadLinkedMove.mockRejectedValue(new Error('canister down'));

    const { result } = renderHook(() => useLinkedMove('tx_1'), { wrapper });

    await waitFor(() => expect(deps.loadLinkedMove).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it.each([
    ['no deal id', undefined, 'me-principal'],
    ['nobody signed in', 'tx_1', null],
  ])('should not look anything up with %s', (_label, dealId, principalId) => {
    deps.principalId = principalId;

    const { result } = renderHook(() => useLinkedMove(dealId), { wrapper });

    expect(result.current).toBeNull();
    expect(deps.loadLinkedMove).not.toHaveBeenCalled();
  });
});

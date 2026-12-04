// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const flow = vi.hoisted(() => ({ navigate: vi.fn(), openModal: vi.fn(), create: vi.fn() }));
vi.mock('react-router-dom', () => ({ useNavigate: () => flow.navigate }));
vi.mock('@/stores/authStore', () => ({ usePrincipalId: () => 'principal-1' }));
vi.mock('@/hooks/useListingStartSale', () => ({ useListingStartSale: () => ({ openModal: flow.openModal, closeModal: vi.fn(), isModalOpen: false, handleComplete: vi.fn() }) }));
vi.mock('@/services/estateAgentListings.service', () => ({ estateAgentListingsService: { create: flow.create } }));

import { useListingCreateFlow } from '../useListingCreateFlow';
import type { CreateAgentListingInput } from '@/services/estateAgentListings.service';

function wrapper({ children }: { children: ReactNode }): JSX.Element {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

const INPUT = { organisation_id: 'org-1', source: 'manual', source_url: null, listing: {}, provenance: {} } as unknown as CreateAgentListingInput;

beforeEach(() => vi.clearAllMocks());

describe('useListingCreateFlow', () => {
  it('should open the Start sale step after adding a property for sale', async () => {
    flow.create.mockResolvedValue({ id: 'l1', market: 'sale' });
    const { result } = renderHook(() => useListingCreateFlow('org-1'), { wrapper });
    act(() => result.current.mutation.mutate(INPUT));
    await waitFor(() => expect(flow.openModal).toHaveBeenCalled());
    expect(flow.navigate).not.toHaveBeenCalled();
  });

  it('should go straight to the landlords on the listing after adding a property to let, which never starts a sale', async () => {
    flow.create.mockResolvedValue({ id: 'l2', market: 'let' });
    const { result } = renderHook(() => useListingCreateFlow('org-1'), { wrapper });
    act(() => result.current.mutation.mutate(INPUT));
    await waitFor(() => expect(flow.navigate).toHaveBeenCalledWith('/pro/estate-agent/listings/l2?tab=sellers'));
    expect(flow.openModal).not.toHaveBeenCalled();
  });
});

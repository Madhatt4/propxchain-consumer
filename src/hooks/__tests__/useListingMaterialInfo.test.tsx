// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useListingMaterialInfo } from '../useListingMaterialInfo';
import type { AgentListingRow } from '@/types/estateAgentListing.types';

const mocks = vi.hoisted(() => ({ getTA6: vi.fn(), broadband: vi.fn(), report: vi.fn() }));
vi.mock('@/services/epc.service', () => ({ lookupEpc: vi.fn().mockResolvedValue(null) }));
vi.mock('@/services/icp.service', () => ({ icpService: { getTA6: mocks.getTA6 } }));
vi.mock('@/services/broadband.service', () => ({ lookupBroadband: mocks.broadband }));
vi.mock('@/services/propertyIntelligenceService', () => ({ MAX_GEOMETRY_WKT_LENGTH: 1500, getPropertyIntelligence: mocks.report }));

const SAVED_BY_SELLER = { value: 'Connected', source: 'seller' };
const row = {
  id: 'l1',
  transaction_id: 'tx_1',
  listing: { postcode: 'SG19 1AA', address: '1 High Street, Sandy' },
  material_info: { broadband: SAVED_BY_SELLER },
} as unknown as AgentListingRow;

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }): JSX.Element {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useListingMaterialInfo broadband', () => {
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mocks.broadband.mockReset().mockResolvedValue({ maxDownMbps: 80, maxUpMbps: 20 });
    mocks.report.mockReset().mockResolvedValue({ floodZone: null, surfaceWater: null, heritage: null, pricePaid: null });
  });

  it('should not report records as found until the seller answers have loaded', async () => {
    let finish: (value: unknown) => void = () => undefined;
    mocks.getTA6.mockReset().mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { result } = renderHook(() => useListingMaterialInfo(row), { wrapper });
    await act(async () => { await result.current.checkPublicRecords(); });
    expect(result.current.recordsStatus).toBe('checking');
    expect(result.current.info.broadband).toEqual(SAVED_BY_SELLER);
    await act(async () => { finish(null); });
    await waitFor(() => expect(result.current.recordsStatus).toBe('found'));
    expect(result.current.info.broadband.source).toBe('records');
  });

  it('should keep the saved seller answer when their form cannot be read', async () => {
    mocks.getTA6.mockReset().mockRejectedValue(new Error('no access'));
    const { result } = renderHook(() => useListingMaterialInfo(row), { wrapper });
    await act(async () => { await result.current.checkPublicRecords(); });
    await waitFor(() => expect(result.current.recordsStatus).toBe('found'));
    expect(result.current.info.broadband).toEqual(SAVED_BY_SELLER);
  });
});

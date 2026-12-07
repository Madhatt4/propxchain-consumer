// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi, beforeEach } from 'vitest';

import { estateAgentListingsService, withPortalFieldDefaults } from '../estateAgentListings.service';
import { emptyMaterialInfo } from '@/utils/materialInfo';
import type { AgentListingRow } from '@/types/estateAgentListing.types';

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockEq = vi.fn(() => ({ select: mockSelect }));
const mockUpdate = vi.fn((_patch: unknown) => ({ eq: mockEq }));

vi.mock('@/services/principalProof', () => ({ buildPrincipalProof: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => ({ update: mockUpdate })) },
}));

function rowWithoutPortalColumns(): Omit<AgentListingRow, 'property_type_code' | 'summary' | 'display_address'> {
  return {
    id: 'listing-1', organisation_id: 'org-1', slug: null, status: 'for_sale', source: 'manual',
    source_url: null, agent_url: null, listing: { postcode: 'SG19 1AB' } as AgentListingRow['listing'],
    provenance: {}, material_info: emptyMaterialInfo(), transaction_id: null, market: 'sale',
    jurisdiction: null, published_at: null, created_at: '2026-12-07T00:00:00Z', updated_at: '2026-12-07T00:00:00Z',
  };
}

describe('withPortalFieldDefaults', () => {
  it('should fill null for portal columns the database does not have yet', () => {
    const row = withPortalFieldDefaults(rowWithoutPortalColumns());

    expect(row.property_type_code).toBeNull();
    expect(row.summary).toBeNull();
    expect(row.display_address).toBeNull();
  });

  it('should keep portal values the database returns', () => {
    const row = withPortalFieldDefaults({
      ...rowWithoutPortalColumns(),
      property_type_code: 4,
      summary: 'A bright three bed home.',
      display_address: 'Laburnum Road, Sandy',
    });

    expect(row.property_type_code).toBe(4);
    expect(row.summary).toBe('A bright three bed home.');
    expect(row.display_address).toBe('Laburnum Road, Sandy');
  });
});

describe('estateAgentListingsService.update — portal fields', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should write property_type_code, summary and display_address', async () => {
    const patch = { property_type_code: 4, summary: 'A bright three bed home.', display_address: 'Laburnum Road, Sandy' };
    mockSingle.mockResolvedValue({ data: { ...rowWithoutPortalColumns(), ...patch }, error: null });

    const result = await estateAgentListingsService.update('listing-1', patch);

    expect(mockUpdate).toHaveBeenCalledWith(patch);
    expect(result.property_type_code).toBe(4);
    expect(result.display_address).toBe('Laburnum Road, Sandy');
  });

  it('should not send portal columns when the caller does not change them', async () => {
    mockSingle.mockResolvedValue({ data: rowWithoutPortalColumns(), error: null });

    const result = await estateAgentListingsService.update('listing-1', { agent_url: null });

    expect(mockUpdate).toHaveBeenCalledWith({ agent_url: null });
    expect(result.summary).toBeNull();
  });
});

// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { UseMutationResult } from '@tanstack/react-query';

import { useListingDetailHandlers } from '../useListingDetailHandlers';
import { emptyMaterialInfo } from '@/utils/materialInfo';
import type { AgentListingPatch } from '@/services/estateAgentListings.service';
import type { PropertyListing, ProvenanceMap } from '@/types/listing.types';

vi.mock('@/services/estateAgentListings.service', () => ({ estateAgentListingsService: { update: vi.fn() } }));

const listing = { address: '45 Laburnum Road', postcode: 'SG19 1AB', price: 250000 } as PropertyListing;
const provenance = {} as ProvenanceMap;

function setup(): { mutate: ReturnType<typeof vi.fn>; save: ReturnType<typeof useListingDetailHandlers>['handleDetailsSave'] } {
  const mutate = vi.fn();
  const updateMutation = { mutate } as unknown as UseMutationResult<unknown, Error, AgentListingPatch>;
  const { result } = renderHook(() => useListingDetailHandlers(updateMutation, emptyMaterialInfo(), {}, null));
  return { mutate, save: result.current.handleDetailsSave };
}

describe('useListingDetailHandlers — handleDetailsSave', () => {
  it('should save the listing and the portal details in one update, so neither is saved without the other', () => {
    const { mutate, save } = setup();

    save(listing, provenance, null, { propertyTypeCode: 4, summary: 'A bright three bed home.', displayAddress: null });

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0]).toEqual(expect.objectContaining({
      listing,
      provenance,
      agent_url: null,
      property_type_code: 4,
      summary: 'A bright three bed home.',
      display_address: null,
    }));
  });

  it('should leave the portal columns out when the form does not manage them', () => {
    const { mutate, save } = setup();

    save(listing, provenance, undefined);

    expect(mutate).toHaveBeenCalledTimes(1);
    const patch = mutate.mock.calls[0][0] as AgentListingPatch;
    expect(patch).not.toHaveProperty('property_type_code');
    expect(patch).not.toHaveProperty('summary');
    expect(patch).not.toHaveProperty('display_address');
    expect(patch).not.toHaveProperty('agent_url');
  });
});

describe('useListingDetailHandlers public records', () => {
  function savedBroadband(updated: PropertyListing): unknown {
    const mutate = vi.fn();
    const updateMutation = { mutate } as unknown as UseMutationResult<unknown, Error, AgentListingPatch>;
    const records = { broadband: 'Up to 80 Mbps download (Ofcom estimate)' };
    const { result } = renderHook(() => useListingDetailHandlers(updateMutation, emptyMaterialInfo(), {}, null, {}, records, listing));
    result.current.handleDetailsSave(updated, provenance, undefined);
    return (mutate.mock.calls[0][0] as AgentListingPatch).material_info?.broadband;
  }

  it('should keep them when the address is unchanged', () => {
    expect(savedBroadband({ ...listing, price: 260000 })).toEqual({ value: 'Up to 80 Mbps download (Ofcom estimate)', source: 'records' });
  });

  it('should drop them when the address or postcode changes', () => {
    expect(savedBroadband({ ...listing, address: '47 Laburnum Road' })).toEqual({ value: null, source: 'missing' });
    expect(savedBroadband({ ...listing, postcode: 'SG19 2BB' })).toEqual({ value: null, source: 'missing' });
  });
});

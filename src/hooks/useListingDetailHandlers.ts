// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

/**
 * The two save handlers ListingDetailPage passes down to its sections,
 * extracted so the page's own body stays under the 50-line
 * declaration-to-close budget.
 */

import { useCallback } from 'react';
import type { UseMutationResult } from '@tanstack/react-query';

import { homeAddressKey } from '@/utils/homeAddress';
import { buildMaterialInfo } from '@/utils/materialInfo';
import { estateAgentListingsService } from '@/services/estateAgentListings.service';
import { agentDetailsColumns } from '@/components/forms/listingAgentDetails';
import type { AgentListingDetails } from '@/components/forms/listingAgentDetails';
import type { MaterialInfo, MaterialInfoOverrides, PublicRecordFacts, SellerPartB } from '@/types/materialInfo.types';
import type { PropertyListing, ProvenanceMap } from '@/types/listing.types';
import type { EpcCertificate } from '@/services/epc.service';

type UpdatePatch = Parameters<typeof estateAgentListingsService.update>[1];

export interface UseListingDetailHandlersResult {
  handleDetailsSave: (
    updated: PropertyListing,
    provenance: ProvenanceMap,
    agentUrl: string | null | undefined,
    agentDetails?: AgentListingDetails,
  ) => void;
  handleMaterialInfoSave: () => void;
}

export function useListingDetailHandlers(
  updateMutation: UseMutationResult<unknown, Error, UpdatePatch>,
  info: MaterialInfo,
  overrides: MaterialInfoOverrides,
  epc: EpcCertificate | null,
  seller: SellerPartB = {},
  records: PublicRecordFacts = {},
  current: PropertyListing | null = null,
): UseListingDetailHandlersResult {
  const handleDetailsSave = useCallback(
    (updated: PropertyListing, provenance: ProvenanceMap, agentUrl: string | null | undefined, agentDetails?: AgentListingDetails): void => {
      // Rebuild material_info from the just-edited listing rather than
      // saving the stale merged view — otherwise the saved panel can lag
      // an edit to price/tenure/etc. until the agent separately hits
      // "Save material information".
      const isSameHome = !current || homeAddressKey(current) === homeAddressKey(updated);
      const rebuiltInfo = buildMaterialInfo(updated, epc, overrides, seller, isSameHome ? records : {});
      // Omit the column entirely when the form wasn't managing it. Sending
      // `null` here would blank an agency's saved URL on any save from a
      // surface that doesn't show the field.
      updateMutation.mutate({
        listing: updated,
        provenance,
        material_info: rebuiltInfo,
        ...(agentUrl === undefined ? {} : { agent_url: agentUrl }),
        ...(agentDetails ? agentDetailsColumns(agentDetails) : {}),
      });
    },
    [updateMutation, epc, overrides, seller, records, current],
  );

  const handleMaterialInfoSave = useCallback((): void => {
    updateMutation.mutate({ material_info: info });
  }, [updateMutation, info]);

  return { handleDetailsSave, handleMaterialInfoSave };
}
